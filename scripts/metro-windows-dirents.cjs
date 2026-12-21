/* global __dirname */
// On Windows, OneDrive reparse points can look like symlinks to readdir
// even when lstat sees regular files. Metro would call readlink on them.
const fs = require('node:fs');
const path = require('node:path');

const project = path.resolve(__dirname, '..') + path.sep;
const readdir = fs.readdir;

fs.readdir = function readProjectDirectory(directory, options, callback) {
  if (
    !options?.withFileTypes ||
    typeof callback !== 'function' ||
    typeof directory !== 'string' ||
    !(path.resolve(directory) + path.sep).startsWith(project)
  ) {
    return readdir.apply(this, arguments);
  }

  return readdir.call(this, directory, options, (error, entries) => {
    if (error) return callback(error);
    const links = entries.filter(entry => entry.isSymbolicLink() && typeof entry.name === 'string');
    if (!links.length) return callback(null, entries);

    Promise.all(links.map(async entry => {
      const stats = await fs.promises.lstat(path.join(entry.parentPath ?? directory, entry.name));
      if (stats.isSymbolicLink()) return;
      entry.isSymbolicLink = () => false;
      entry.isDirectory = () => stats.isDirectory();
      entry.isFile = () => stats.isFile();
    })).then(() => callback(null, entries), callback);
  });
};
