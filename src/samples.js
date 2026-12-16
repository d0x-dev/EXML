/**
 * Curated realistic XML presets for immediate exploration.
 */

export const XML_SAMPLES = [
  {
    id: 'workspace',
    label: 'App Config',
    filename: 'workspace.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<workspace name="EXML Studio" version="2.4.0" platform="macOS">
  <!-- Core editor and live preview settings -->
  <appearance theme="graphite" font="JetBrains Mono" fontSize="13">
    <window trafficLights="true" vibrancy="sidebar" splitRatio="0.50" />
    <syntax>
      <token name="tag" color="#7DD3FC" />
      <token name="attribute" color="#FBBF24" />
      <token name="string" color="#86EFAC" />
      <token name="comment" color="#6E7681" />
    </syntax>
  </appearance>
  <pipeline debounceMs="16" strictValidation="true">
    <parser engine="DOMParser" preserveComments="true" />
    <views>
      <view id="tree" default="true">Structured Tree</view>
      <view id="render">Live Render</view>
      <view id="formatted">Formatted</view>
      <view id="json">JSON</view>
    </views>
  </pipeline>
  <shortcuts>
    <binding action="openFile" keys="Cmd+O" />
    <binding action="formatXml" keys="Cmd+Shift+F" />
    <binding action="searchNodes" keys="Cmd+K" />
  </shortcuts>
</workspace>`,
  },
  {
    id: 'svg',
    label: 'SVG Vector',
    filename: 'compass-mark.svg',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" width="320" height="200">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#181B20" />
      <stop offset="100%" stop-color="#0F1115" />
    </linearGradient>
    <linearGradient id="needleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38BDF8" />
      <stop offset="100%" stop-color="#2563EB" />
    </linearGradient>
  </defs>
  <rect x="10" y="10" width="300" height="180" rx="18" fill="url(#bgGrad)" stroke="#2E3440" stroke-width="1.5" />
  <circle cx="160" cy="100" r="56" fill="none" stroke="#2D333E" stroke-width="1.5" stroke-dasharray="4 4" />
  <circle cx="160" cy="100" r="42" fill="#161920" stroke="#3B82F6" stroke-width="2" />
  <polygon points="160,64 172,100 160,94 148,100" fill="url(#needleGrad)" />
  <polygon points="160,136 172,100 160,106 148,100" fill="#475569" />
  <circle cx="160" cy="100" r="5" fill="#F8FAFC" />
  <text x="160" y="172" text-anchor="middle" fill="#94A3B8" font-family="Inter, sans-serif" font-size="11" letter-spacing="2">EXML VECTOR LIVE</text>
</svg>`,
  },
  {
    id: 'plist',
    label: 'macOS Plist',
    filename: 'Info.plist',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
  <dict>
    <key>CFBundleName</key>
    <string>EXML Viewer</string>
    <key>CFBundleIdentifier</key>
    <string>dev.exml.workbench</string>
    <key>CFBundleShortVersionString</key>
    <string>2.4.0</string>
    <key>LSMinimumSystemVersion</key>
    <string>14.0</string>
    <key>NSHighResolutionCapable</key>
    <true />
    <key>SupportedExtensions</key>
    <array>
      <string>xml</string>
      <string>svg</string>
      <string>plist</string>
      <string>xsd</string>
    </array>
  </dict>
</plist>`,
  },
  {
    id: 'rss',
    label: 'RSS Feed',
    filename: 'changelog-feed.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Release Notes — Developer Platform</title>
    <link>https://releases.example.dev</link>
    <description>Weekly engineering updates, runtime benchmarks, and tooling releases.</description>
    <item>
      <title>Zero-Copy XML Tokenizer v2.4</title>
      <pubDate>Tue, 15 Dec 2026 09:30:00 GMT</pubDate>
      <category>Performance</category>
      <description>Reduced syntax highlight latency to under 2ms for 5,000-line manifests with incremental line tracking.</description>
    </item>
    <item>
      <title>macOS Sequoia Window Chrome &amp; Inspector</title>
      <pubDate>Fri, 11 Dec 2026 14:15:00 GMT</pubDate>
      <category>Interface</category>
      <description>Added split-pane XPath filtering, attribute badges, and instant JSON export with one-click copy.</description>
    </item>
    <item>
      <title>Live SVG &amp; Plist Render Targets</title>
      <pubDate>Mon, 07 Dec 2026 11:00:00 GMT</pubDate>
      <category>Preview</category>
      <description>SVG files render on a calibrated checkerboard canvas with live bounding box metrics as you edit.</description>
    </item>
  </channel>
</rss>`,
  },
  {
    id: 'android',
    label: 'Android Vector',
    filename: 'ic_shield_badge.xml',
    content: `<?xml version="1.0" encoding="utf-8"?>
<vector xmlns:android="http://schemas.android.com/apk/res/android"
    android:width="240dp"
    android:height="240dp"
    android:viewportWidth="24"
    android:viewportHeight="24">
    <group
        android:name="badge_group"
        android:pivotX="12"
        android:pivotY="12"
        android:scaleX="0.92"
        android:scaleY="0.92">
        <path
            android:name="shield_fill"
            android:fillColor="#FF1E293B"
            android:strokeColor="#FF38BDF8"
            android:strokeWidth="1.25"
            android:strokeLineJoin="round"
            android:pathData="M12,2L4,5.5V11.2C4,16.4 7.4,21.1 12,22.5C16.6,21.1 20,16.4 20,11.2V5.5L12,2Z" />
        <path
            android:name="check_stroke"
            android:fillColor="#00000000"
            android:strokeColor="#FF34D399"
            android:strokeWidth="1.8"
            android:strokeLineCap="round"
            android:strokeLineJoin="round"
            android:pathData="M8.5,12.2L10.9,14.6L15.8,9.6" />
    </group>
</vector>`,
  },
  {
    id: 'pom',
    label: 'Maven POM',
    filename: 'pom.xml',
    content: `<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
  <modelVersion>4.0.0</modelVersion>
  <groupId>dev.exml</groupId>
  <artifactId>exml-runtime</artifactId>
  <version>2.4.0</version>
  <packaging>jar</packaging>

  <properties>
    <java.version>21</java.version>
    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
  </properties>

  <dependencies>
    <dependency>
      <groupId>org.junit.jupiter</groupId>
      <artifactId>junit-jupiter</artifactId>
      <version>5.11.4</version>
      <scope>test</scope>
    </dependency>
  </dependencies>
</project>`,
  },
];
