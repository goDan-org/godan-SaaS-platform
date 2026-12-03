import { execFile } from 'node:child_process';
import path from 'node:path';
import { promisify } from 'node:util';
import { inspectZip } from './check-netlify-function-size.mjs';

const execFileAsync = promisify(execFile);
const handlerName = '___netlify-server-handler.zip';

export async function onPostBuild({ constants }) {
  const artifact = path.resolve(constants.FUNCTIONS_DIST, handlerName);
  const { environmentFiles } = await inspectZip(artifact);
  if (environmentFiles.length === 0) {
    console.log('No environment files found in the Netlify handler archive.');
    return;
  }

  await execFileAsync('zip', ['-q', '-d', artifact, ...environmentFiles]);
  const remaining = (await inspectZip(artifact)).environmentFiles;
  if (remaining.length > 0) {
    throw new Error(
      `Failed to remove environment files from the Netlify handler archive: ${remaining.join(', ')}`,
    );
  }
  console.log(`Removed ${environmentFiles.length} environment file(s) from the Netlify handler archive.`);
}
