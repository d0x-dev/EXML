import test from 'node:test';
import assert from 'node:assert/strict';
import {
  closeFileTab,
  createEntry,
  createInitialWorkspace,
  deleteEntry,
  duplicateEntry,
  getChildren,
  getEntryPath,
  openFileTab,
  renameEntry,
  toggleFolder,
} from '../src/workspace-fs.js';
import { XML_SAMPLES } from '../src/samples.js';

test('createInitialWorkspace seeds folders, sample files, and default open tabs', () => {
  const vfs = createInitialWorkspace(XML_SAMPLES);
  assert.ok(vfs.nodes.length >= 10);
  assert.equal(getEntryPath(vfs, 'file-android'), 'res/drawable/ic_shield_badge.xml');
  const rootChildren = getChildren(vfs, null);
  // Folders come first alphabetically, then files alphabetically
  assert.equal(rootChildren[0].type, 'folder');
  assert.equal(rootChildren[rootChildren.length - 1].type, 'file');
});

test('createEntry creates files and folders, rejects duplicate names unless autoDeduplicate', () => {
  const vfs = createInitialWorkspace(XML_SAMPLES);
  const fld = createEntry(vfs, { parentId: null, type: 'folder', name: 'layouts' });
  assert.equal(fld.ok, true);

  const file = createEntry(vfs, { parentId: fld.entry.id, type: 'file', name: 'main.xml' });
  assert.equal(file.ok, true);
  assert.equal(getEntryPath(vfs, file.entry.id), 'layouts/main.xml');
  assert.equal(vfs.activeFileId, file.entry.id);

  const dup = createEntry(vfs, { parentId: fld.entry.id, type: 'file', name: 'main.xml' });
  assert.equal(dup.ok, false);

  const autoDup = createEntry(vfs, {
    parentId: fld.entry.id,
    type: 'file',
    name: 'main.xml',
    autoDeduplicate: true,
  });
  assert.equal(autoDup.ok, true);
  assert.equal(autoDup.entry.name, 'main-2.xml');
});

test('renameEntry and duplicateEntry update names and paths cleanly', () => {
  const vfs = createInitialWorkspace(XML_SAMPLES);
  const renamed = renameEntry(vfs, 'file-android', 'ic_badge_v2.xml');
  assert.equal(renamed.ok, true);
  assert.equal(getEntryPath(vfs, 'file-android'), 'res/drawable/ic_badge_v2.xml');

  const copied = duplicateEntry(vfs, 'file-android');
  assert.equal(copied.ok, true);
  assert.equal(copied.entry.name, 'ic_badge_v2-copy.xml');
});

test('deleteEntry recursively deletes folder children and selects next remaining tab', () => {
  const vfs = createInitialWorkspace(XML_SAMPLES);
  openFileTab(vfs, 'file-android');
  assert.equal(vfs.activeFileId, 'file-android');

  const res = deleteEntry(vfs, 'fld-res');
  assert.equal(res.ok, true);
  assert.ok(res.deletedIds.includes('fld-res'));
  assert.ok(res.deletedIds.includes('fld-drawable'));
  assert.ok(res.deletedIds.includes('file-android'));
  assert.equal(vfs.openTabIds.includes('file-android'), false);
  assert.notEqual(vfs.activeFileId, 'file-android');
});

test('closeFileTab and toggleFolder manage open tabs and folder expansion state', () => {
  const vfs = createInitialWorkspace(XML_SAMPLES);
  closeFileTab(vfs, 'file-workspace');
  assert.equal(vfs.openTabIds.includes('file-workspace'), false);
  assert.notEqual(vfs.activeFileId, 'file-workspace');

  toggleFolder(vfs, 'fld-config', false);
  assert.equal(vfs.nodes.find((n) => n.id === 'fld-config').expanded, false);
});
