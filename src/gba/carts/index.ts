import type { CartId } from '../../data/carts';
import type { CartFactory } from '../types';
import { createArcade } from './arcade';
import { createDevLog } from './devlog';
import { createLinkCable } from './link';
import { createQuest } from './quest';
import { createSkillTree } from './skilltree';
import { createStarShelf } from './stars';
import { createTennis } from './tennis';

export const CART_FACTORIES: Record<CartId, CartFactory> = {
  quest: createQuest,
  devlog: createDevLog,
  arcade: createArcade,
  skills: createSkillTree,
  tennis: createTennis,
  stars: createStarShelf,
  link: createLinkCable,
};
