// Public entry point for the deck builder and page components.
import { Deck } from './academic.mjs';
import * as L from './layouts.mjs';
import './groups.mjs';
import './extras.mjs';

Deck.prototype.cover = function (o) { return L.cover(this, o); };
Deck.prototype.toc = function (items, o) { return L.toc(this, items, o); };
Deck.prototype.section = function (n, title, o) { return L.section(this, n, title, o); };
Deck.prototype.ending = function (o) { return L.ending(this, o); };

export * from './academic.mjs';
export { IMG_STYLE } from './extras.mjs';
