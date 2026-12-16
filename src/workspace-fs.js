/**
 * EXML Virtual Workspace File System
 * Pure, testable tree store for VS Code-style Explorer folders, files,
 * open tabs, inline rename/create, duplicate, delete, and path resolution.
 */

export function createInitialWorkspace(samples = []) {
  const byId = Object.fromEntries(samples.map((s) => [s.id, s]));

  const nodes = [
    { id: 'fld-res', parentId: null, type: 'folder', name: 'res', expanded: true },
    { id: 'fld-drawable', parentId: 'fld-res', type: 'folder', name: 'drawable', expanded: true },
    { id: 'fld-assets', parentId: null, type: 'folder', name: 'assets', expanded: true },
    { id: 'fld-config', parentId: null, type: 'folder', name: 'config', expanded: true },

    {
      id: 'file-android',
      parentId: 'fld-drawable',
      type: 'file',
      name: byId.android?.filename || 'ic_shield_badge.xml',
      content: byId.android?.content || '<vector xmlns:android="http://schemas.android.com/apk/res/android" />',
      sampleId: 'android',
      dirty: false,
    },
    {
      id: 'file-svg',
      parentId: 'fld-assets',
      type: 'file',
      name: byId.svg?.filename || 'compass-mark.svg',
      content: byId.svg?.content || '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      sampleId: 'svg',
      dirty: false,
    },
    {
      id: 'file-workspace',
      parentId: 'fld-config',
      type: 'file',
      name: byId.workspace?.filename || 'workspace.xml',
      content: byId.workspace?.content || '<workspace />',
      sampleId: 'workspace',
      dirty: false,
    },
    {
      id: 'file-plist',
      parentId: 'fld-config',
      type: 'file',
      name: byId.plist?.filename || 'Info.plist',
      content: byId.plist?.content || '<plist version="1.0"><dict /></plist>',
      sampleId: 'plist',
      dirty: false,
    },
    {
      id: 'file-rss',
      parentId: null,
      type: 'file',
      name: byId.rss?.filename || 'changelog-feed.xml',
      content: byId.rss?.content || '<rss version="2.0"><channel /></rss>',
      sampleId: 'rss',
      dirty: false,
    },
    {
      id: 'file-pom',
      parentId: null,
      type: 'file',
      name: byId.pom?.filename || 'pom.xml',
      content: byId.pom?.content || '<project />',
      sampleId: 'pom',
      dirty: false,
    },
  ];

  return {
    nodes,
    openTabIds: ['file-workspace', 'file-android', 'file-svg'],
    activeFileId: 'file-workspace',
  };
}

export function getEntry(vfs, id) {
  return vfs.nodes.find((n) => n.id === id) || null;
}

export function getChildren(vfs, parentId = null) {
  return vfs.nodes
    .filter((n) => (n.parentId || null) === (parentId || null))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
      return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    });
}

export function getEntryPath(vfs, id) {
  const parts = [];
  let curr = getEntry(vfs, id);
  const guard = new Set();
  while (curr && !guard.has(curr.id)) {
    guard.add(curr.id);
    parts.unshift(curr.name);
    curr = curr.parentId ? getEntry(vfs, curr.parentId) : null;
  }
  return parts.join('/');
}

export function hasSiblingName(vfs, parentId, name, excludeId = null) {
  const target = name.trim().toLowerCase();
  return vfs.nodes.some(
    (n) =>
      (n.parentId || null) === (parentId || null) &&
      n.id !== excludeId &&
      n.name.toLowerCase() === target
  );
}

export function deduplicateName(vfs, parentId, desiredName) {
  const clean = desiredName.trim() || 'untitled.xml';
  if (!hasSiblingName(vfs, parentId, clean)) return clean;

  const dotIdx = clean.lastIndexOf('.');
  const base = dotIdx > 0 ? clean.slice(0, dotIdx) : clean;
  const ext = dotIdx > 0 ? clean.slice(dotIdx) : '';

  let counter = 2;
  while (hasSiblingName(vfs, parentId, `${base}-${counter}${ext}`)) {
    counter++;
  }
  return `${base}-${counter}${ext}`;
}

export function createEntry(vfs, { parentId = null, type = 'file', name, content = '', autoDeduplicate = false }) {
  const rawName = (name || '').trim();
  if (!rawName) return { ok: false, error: 'Name cannot be empty' };
  if (rawName.includes('/') || rawName.includes('\\')) {
    return { ok: false, error: 'Name cannot contain slashes' };
  }

  let finalName = rawName;
  if (hasSiblingName(vfs, parentId, finalName)) {
    if (!autoDeduplicate) {
      return { ok: false, error: `"${finalName}" already exists in this folder` };
    }
    finalName = deduplicateName(vfs, parentId, finalName);
  }

  const id = `${type === 'folder' ? 'fld' : 'file'}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const entry =
    type === 'folder'
      ? { id, parentId: parentId || null, type: 'folder', name: finalName, expanded: true }
      : {
          id,
          parentId: parentId || null,
          type: 'file',
          name: finalName,
          content:
            content ||
            `<?xml version="1.0" encoding="UTF-8"?>\n<root>\n  <!-- ${finalName} -->\n</root>`,
          dirty: false,
        };

  vfs.nodes.push(entry);

  // Ensure parent folder is expanded
  if (parentId) {
    const parent = getEntry(vfs, parentId);
    if (parent && parent.type === 'folder') parent.expanded = true;
  }

  if (entry.type === 'file') {
    if (!vfs.openTabIds.includes(entry.id)) vfs.openTabIds.push(entry.id);
    vfs.activeFileId = entry.id;
  }

  return { ok: true, entry };
}

export function renameEntry(vfs, id, newName) {
  const entry = getEntry(vfs, id);
  if (!entry) return { ok: false, error: 'Item not found' };

  const clean = (newName || '').trim();
  if (!clean) return { ok: false, error: 'Name cannot be empty' };
  if (clean.includes('/') || clean.includes('\\')) {
    return { ok: false, error: 'Name cannot contain slashes' };
  }
  if (hasSiblingName(vfs, entry.parentId || null, clean, id)) {
    return { ok: false, error: `"${clean}" already exists` };
  }

  entry.name = clean;
  return { ok: true, entry };
}

export function deleteEntry(vfs, id) {
  const entry = getEntry(vfs, id);
  if (!entry) return { ok: false, deletedIds: [] };

  const toDelete = new Set([id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const n of vfs.nodes) {
      if (n.parentId && toDelete.has(n.parentId) && !toDelete.has(n.id)) {
        toDelete.add(n.id);
        changed = true;
      }
    }
  }

  vfs.nodes = vfs.nodes.filter((n) => !toDelete.has(n.id));
  vfs.openTabIds = vfs.openTabIds.filter((tid) => !toDelete.has(tid));

  if (toDelete.has(vfs.activeFileId)) {
    vfs.activeFileId = vfs.openTabIds[vfs.openTabIds.length - 1] || vfs.nodes.find((n) => n.type === 'file')?.id || null;
    if (vfs.activeFileId && !vfs.openTabIds.includes(vfs.activeFileId)) {
      vfs.openTabIds.push(vfs.activeFileId);
    }
  }

  return { ok: true, deletedIds: Array.from(toDelete) };
}

export function duplicateEntry(vfs, id) {
  const entry = getEntry(vfs, id);
  if (!entry || entry.type !== 'file') return { ok: false, error: 'Only files can be duplicated' };
  const dotIdx = entry.name.lastIndexOf('.');
  const desired =
    dotIdx > 0
      ? `${entry.name.slice(0, dotIdx)}-copy${entry.name.slice(dotIdx)}`
      : `${entry.name}-copy`;
  return createEntry(vfs, {
    parentId: entry.parentId || null,
    type: 'file',
    name: desired,
    content: entry.content,
    autoDeduplicate: true,
  });
}

export function openFileTab(vfs, fileId) {
  const file = getEntry(vfs, fileId);
  if (!file || file.type !== 'file') return false;
  if (!vfs.openTabIds.includes(fileId)) {
    vfs.openTabIds.push(fileId);
  }
  vfs.activeFileId = fileId;
  return true;
}

export function closeFileTab(vfs, fileId) {
  const idx = vfs.openTabIds.indexOf(fileId);
  if (idx === -1) return;
  vfs.openTabIds.splice(idx, 1);
  if (vfs.activeFileId === fileId) {
    vfs.activeFileId = vfs.openTabIds[Math.max(0, idx - 1)] || vfs.openTabIds[0] || null;
  }
}

export function toggleFolder(vfs, folderId, forceState = null) {
  const folder = getEntry(vfs, folderId);
  if (!folder || folder.type !== 'folder') return;
  folder.expanded = forceState === null ? !folder.expanded : Boolean(forceState);
}
