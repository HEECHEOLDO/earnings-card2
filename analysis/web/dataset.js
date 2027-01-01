// Metadata is published after base_commit. The asset bytes belong to base_commit,
// whereas each index must match the manifest's exact sorted-path fingerprint.
export async function fileIndex(manifest, group, read) {
  const path = 'data/metadata/files/' + group + '.json';
  const dataset = manifest.datasets.find((d) => d.index === path);
  if (
    !dataset ||
    dataset.schema_version !== 1 ||
    dataset.error === true ||
    dataset.success === false ||
    !Number.isSafeInteger(dataset.files) ||
    dataset.files < 1 ||
    !/^[a-f0-9]{64}$/.test(dataset.data_version)
  )
    throw Error('source status');
  const list = await read('main', path);
  if (!list || Array.isArray(list) || typeof list !== 'object') throw Error('index type');
  const names = Object.keys(list).sort();
  if (names.length !== dataset.files) throw Error('files');
  // tools/data_manifest.py uses json.dumps(files, sort_keys=True) on these ASCII paths.
  const rows = names.map((name) => {
    if (
      !/^data\/[a-zA-Z0-9_./-]+\.json$/.test(name) ||
      name.includes('..') ||
      typeof list[name] !== 'string' ||
      !/^[a-f0-9]{64}$/.test(list[name])
    )
      throw Error('file key');
    return JSON.stringify(name) + ': ' + JSON.stringify(list[name]);
  });
  const bytes = new TextEncoder().encode('{' + rows.join(', ') + '}');
  const fingerprint = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (n) =>
    n.toString(16).padStart(2, '0'),
  ).join('');
  if (fingerprint !== dataset.data_version) throw Error('index version');
  return list;
}
