import { describe, expect, it } from 'vitest';
const noteIsValid=(note:string):boolean=>note.trim().length>=3;
describe('correction validation',()=>{it('requires a note of at least three characters',()=>{expect(noteIsValid('ok')).toBe(false);expect(noteIsValid('Reviewed shift')).toBe(true)})});
