import { h, linkAttributes } from '../dom';
import { Menu } from '../menu';
import type { Cart, SkillEntry } from '../types';

/**
 * Where each skill sits on the tree: three branches off one root. A skill not
 * listed here still shows up, on a fourth row, so adding one to the content
 * folder never silently drops it from the site.
 */
const BRANCHES: { name: string; skills: string[] }[] = [
  {
    name: 'Review loop',
    skills: ['comment-detective', 'comment-conductor', 'change-review-digest'],
  },
  { name: 'Agent craft', skills: ['skill-thief', 'ux-deep-dive'] },
  { name: 'Personal', skills: ['write-like-grant', 'goodreads-export'] },
];
/** The tree's drawing area, in LCD pixels: root, then branch names, then skills. */
const TREE_HEIGHT = 106;
const NODE = 16;
const ROOT = { x: 6, width: 30 };
const BRANCH = { x: 46, width: 52 };
const COLUMN_X = [110, 152, 194];

export function createSkillTree(): Cart {
  let menu: Menu;
  let grid: (number | null)[][] = [];
  let quit = () => {};

  return {
    start({ ui, data, sound, quit: leave }) {
      quit = leave;
      ui.classList.add('screen-skills');
      const known = new Set(BRANCHES.flatMap((branch) => branch.skills));
      const extra = data.skills
        .filter((skill) => !known.has(skill.id))
        .map((skill) => skill.id);
      const branches = extra.length
        ? [...BRANCHES, { name: 'More', skills: extra }]
        : BRANCHES;

      const name = h('h3', { class: 'skill-name' });
      const about = h('p', { class: 'skill-about' });
      const action = h('p', { class: 'skill-action' });
      const nodes: HTMLElement[] = [];
      const shown: SkillEntry[] = [];
      let wires = '';
      grid = [];

      const tree = h('div', { class: 'skill-tree' });
      const middle = TREE_HEIGHT / 2;
      tree.append(
        h(
          'p',
          {
            class: 'skill-root',
            style: `left:${ROOT.x}px;top:${middle - NODE / 2}px`,
          },
          'Grant',
        ),
      );

      branches.forEach((branch, row) => {
        // Rows share the height evenly, so a fourth branch still fits.
        const centre = Math.round(
          (TREE_HEIGHT / branches.length) * (row + 0.5),
        );
        const y = centre - NODE / 2;
        const line: (number | null)[] = [];
        const trunk = ROOT.x + ROOT.width + 5;
        wires += `<path d="M${ROOT.x + ROOT.width} ${middle} H${trunk} V${centre} H${BRANCH.x}"/>`;
        tree.append(
          h(
            'p',
            {
              class: 'skill-branch',
              style: `left:${BRANCH.x}px;top:${centre - 6}px;width:${BRANCH.width}px`,
            },
            branch.name,
          ),
        );
        let fromX = BRANCH.x + BRANCH.width;
        branch.skills.forEach((id, column) => {
          const skill = data.skills.find((entry) => entry.id === id);
          if (!skill) return line.push(null);
          const x = COLUMN_X[column] ?? COLUMN_X.at(-1)!;
          wires += `<path d="M${fromX} ${centre} H${x}"/>`;
          fromX = x + NODE;
          const attributes = {
            class: 'skill-node',
            style: `left:${x}px;top:${y}px`,
            'aria-label': skill.href ? skill.title : `${skill.title} (private)`,
            'data-locked': String(!skill.href),
          };
          const node = skill.href
            ? h('a', { ...attributes, ...linkAttributes(skill.href) })
            : h('button', { ...attributes, type: 'button' });
          line.push(nodes.length);
          nodes.push(node);
          shown.push(skill);
          tree.append(node);
        });
        grid.push(line);
      });

      tree.prepend(
        h('div', {
          class: 'skill-wires',
          html: `<svg viewBox="0 0 240 ${TREE_HEIGHT}" aria-hidden="true">${wires}</svg>`,
        }),
      );
      ui.append(
        h(
          'header',
          { class: 'lcd-bar' },
          h('h2', {}, 'Skill Tree'),
          h(
            'p',
            {},
            `${shown.filter((skill) => skill.href).length} public, ${shown.filter((skill) => !skill.href).length} locked`,
          ),
        ),
        tree,
        h('div', { class: 'skill-card' }, name, about, action),
      );

      menu = new Menu(nodes, {
        sound,
        onChange: (index) => {
          const skill = shown[index]!;
          name.textContent = skill.title;
          about.textContent = skill.summary;
          action.replaceChildren(
            ...(skill.href
              ? [h('b', {}, 'A'), ' View on GitHub']
              : ['Private. Not published.']),
          );
        },
      });
    },
    stop() {},
    press(button, repeat) {
      if (button === 'b' && !repeat) return quit();
      if (button === 'a' && !repeat) return menu.activate();
      const row = grid.findIndex((line) => line.includes(menu.index));
      if (row < 0) return;
      const column = grid[row]!.indexOf(menu.index);
      const at = (r: number, c: number): number | null => {
        const line = grid[r];
        if (!line) return null;
        // Rows have different lengths, so fall back to the last node in a shorter row.
        for (let i = Math.min(c, line.length - 1); i >= 0; i--)
          if (line[i] !== null && line[i] !== undefined) return line[i]!;
        return null;
      };
      const target =
        button === 'left'
          ? at(row, column - 1)
          : button === 'right'
            ? column + 1 < grid[row]!.length
              ? at(row, column + 1)
              : null
            : button === 'up'
              ? at(row - 1, column)
              : button === 'down'
                ? at(row + 1, column)
                : null;
      if (target !== null && target !== menu.index) menu.select(target);
    },
  };
}
