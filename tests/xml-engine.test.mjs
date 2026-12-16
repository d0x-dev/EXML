import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeXmlPure,
  androidColorToCss,
  androidVectorToSvg,
  astToJson,
  computeLineDiff,
  detectPreviewKind,
  formatXml,
  highlightXmlToHtml,
  minifyXml,
  queryAstNodes,
  toggleXmlLineComment,
} from '../src/xml-engine.js';
import { XML_SAMPLES } from '../src/samples.js';

test('highlightXmlToHtml preserves exact characters and adds syntax classes', () => {
  const xml = '<item id="1"><!-- hi -->text</item>';
  const html = highlightXmlToHtml(xml);
  assert.match(html, /class="tok-tag">item</);
  assert.match(html, /class="tok-attr-name">id</);
  assert.match(html, /class="tok-attr-val">&quot;1&quot;</);
  assert.match(html, /class="tok-comment">&lt;!-- hi --&gt;</);
  // Stripping HTML tags & decoding entities must round-trip exact text
  const stripped = html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
  assert.equal(stripped, xml);
});

test('formatXml pretty-prints nested elements and keeps short inline text compact', () => {
  const raw = '<root><user id="7"><name>Ada</name><role>Admin</role></user></root>';
  const formatted = formatXml(raw, 2);
  assert.equal(
    formatted,
    '<root>\n  <user id="7">\n    <name>Ada</name>\n    <role>Admin</role>\n  </user>\n</root>'
  );
});

test('minifyXml removes formatting whitespace and comments while preserving content', () => {
  const raw = `<root>\n  <!-- comment -->\n  <item a="1">hello world</item>\n</root>`;
  assert.equal(minifyXml(raw), '<root><item a="1">hello world</item></root>');
});

test('analyzeXmlPure validates all built-in samples and detects preview kinds', () => {
  const expectedKinds = {
    workspace: 'document',
    svg: 'svg',
    plist: 'plist',
    rss: 'feed',
    android: 'android-vector',
    pom: 'document',
  };

  for (const sample of XML_SAMPLES) {
    const result = analyzeXmlPure(sample.content);
    assert.equal(result.valid, true, `Sample ${sample.id} should be valid`);
    assert.equal(result.previewKind, expectedKinds[sample.id]);
    assert.ok(result.stats.elements > 0);
  }
});

test('analyzeXmlPure catches mismatched closing tags with exact line number', () => {
  const badXml = `<root>\n  <child>\n  </wrong>\n</root>`;
  const result = analyzeXmlPure(badXml);
  assert.equal(result.valid, false);
  assert.equal(result.error.line, 3);
  assert.match(result.error.message, /Mismatched closing tag/);
});

test('astToJson converts repeated sibling tags into arrays and preserves attributes', () => {
  const xml = `<catalog><book id="1">One</book><book id="2">Two</book></catalog>`;
  const parsed = analyzeXmlPure(xml);
  assert.equal(parsed.valid, true);
  const json = astToJson(parsed.ast);
  assert.deepEqual(json, {
    catalog: {
      book: [
        { '@attributes': { id: '1' }, '#text': 'One' },
        { '@attributes': { id: '2' }, '#text': 'Two' },
      ],
    },
  });
});

test('queryAstNodes matches tag names, attribute values, and XPath paths', () => {
  const parsed = analyzeXmlPure(XML_SAMPLES[0].content);
  const tagHits = queryAstNodes(parsed.ast, 'binding');
  assert.equal(tagHits.size, 3);

  const pathHits = queryAstNodes(parsed.ast, '/workspace/pipeline/views/view');
  assert.equal(pathHits.size, 4);

  const svgParsed = analyzeXmlPure(XML_SAMPLES[1].content);
  assert.equal(detectPreviewKind(svgParsed.ast), 'svg');
});

test('androidColorToCss converts #AARRGGBB and #ARGB correctly', () => {
  assert.equal(androidColorToCss('#FFFFFF').color, '#FFFFFF');
  assert.equal(androidColorToCss('#FF1E293B').color, '#1E293B');
  assert.equal(androidColorToCss('#80FFFFFF').color, 'rgba(255, 255, 255, 0.502)');
  assert.equal(androidColorToCss('#8000').color, 'rgba(0, 0, 0, 0.533)');
  assert.equal(androidColorToCss('@color/primary').isResourceRef, true);
});

test('androidVectorToSvg converts VectorDrawable paths, dp units, groups, and stroke styles', () => {
  const vectorXml = `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="1313dp"
    android:height="1198dp"
    android:viewportWidth="1313"
    android:viewportHeight="1198">
    <group android:translateX="10" android:translateY="20" android:rotation="45" android:pivotX="100" android:pivotY="100">
      <path
          android:name="path_1"
          android:fillColor="#80FFFFFF"
          android:strokeColor="#FFFFFF"
          android:strokeWidth="2"
          android:strokeLineJoin="round"
          android:pathData="M10,10L50,50Z" />
    </group>
</vector>`;
  const parsed = analyzeXmlPure(vectorXml);
  assert.equal(parsed.valid, true);
  assert.equal(parsed.previewKind, 'android-vector');

  const spec = androidVectorToSvg(parsed.ast);
  assert.equal(spec.viewportWidth, 1313);
  assert.equal(spec.viewportHeight, 1198);
  assert.equal(spec.widthLabel, '1313dp');
  assert.equal(spec.pathCount, 1);
  assert.match(spec.svgString, /viewBox="0 0 1313 1198"/);
  assert.match(spec.svgString, /stroke-linejoin="round"/);
  assert.match(spec.svgString, /stroke-width="2"/);
  assert.match(spec.svgString, /fill="rgba\(255, 255, 255, 0\.502\)"/);
  assert.match(spec.svgString, /transform="translate\(10, 20\) translate\(100, 100\) rotate\(45\) translate\(-100, -100\)"/);
});

test('computeLineDiff detects added, removed, and unchanged lines', () => {
  const base = '<root>\n  <a>1</a>\n  <b>2</b>\n</root>';
  const next = '<root>\n  <a>1</a>\n  <c>3</c>\n</root>';
  const diff = computeLineDiff(base, next);
  assert.equal(diff.added, 1);
  assert.equal(diff.removed, 1);
  assert.equal(diff.unchanged, 3);
});

test('toggleXmlLineComment comments and uncomments selected line cleanly', () => {
  const xml = '<root>\n  <item id="1" />\n</root>';
  const commented = toggleXmlLineComment(xml, 10, 10);
  assert.equal(commented.text, '<root>\n  <!-- <item id="1" /> -->\n</root>');
  const uncommented = toggleXmlLineComment(commented.text, 12, 12);
  assert.equal(uncommented.text, xml);
});
