export const MAX_LINES: number;
export const REF_FOLDERS: string[];
export interface Rule {
  id: string;
  /** Tagged (device) or (manual): checked by a person, not a test. */
  untestable: boolean;
}
export interface DocsResult {
  problems: string[];
  untested: string[];
}
export function findRules(text: string): Rule[];
export function indexLinks(indexText: string): string[];
export function checkDocs(input: {
  docs: { path: string; text: string }[];
  indexText: string;
  exists: (link: string) => boolean;
  testText: string;
}): DocsResult;
export function checkRepo(root: string): DocsResult;
