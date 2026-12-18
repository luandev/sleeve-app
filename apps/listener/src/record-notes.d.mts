import type {Album,Track} from './api';
export type Credit = {label:string; value:string; links:{url:string; title:string}[]};
export function listeningNotes(tracks:Track[]): string[];
export function recordNotes(album:Album,get:(path:string)=>Promise<unknown>): Promise<Credit[]>;
export function creditHeading(label:string):string;
