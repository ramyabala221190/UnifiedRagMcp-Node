import fs from 'node:fs/promises';
import path from 'node:path';

export async function retreiveData(filename:string) {
    return await fs.readFile(path.join(`${process.cwd()}`, 'data', filename), 'utf-8');
}
