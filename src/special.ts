import { AVENUE } from './avenue';
import { HOSPITAL } from './hospital';
import { PUBLIC } from './public';
import { STREETS } from './streets';
import { TOWN } from './town';

/** Every building drawn one by one, by its number on the map; they hang their own boards. */
export const SPECIAL = { ...PUBLIC, ...STREETS, ...HOSPITAL, ...TOWN, ...AVENUE };
