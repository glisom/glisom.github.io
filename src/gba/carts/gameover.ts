import { h } from '../dom';
import type { Cart } from '../types';

/** The 404 page: the address was wrong, so the console says so and offers a way on. */
export function createGameOver(next: () => void): Cart {
  return {
    start({ ui, sound }) {
      ui.classList.add('screen-gameover');
      const again = h(
        'button',
        { class: 'gameover-continue lcd-blink', type: 'button' },
        'Press Start to continue',
      );
      again.addEventListener('click', next);
      ui.append(
        h('p', { class: 'gameover-title' }, 'Game Over'),
        h(
          'p',
          { class: 'gameover-text' },
          'That page is not on any cartridge.',
        ),
        again,
      );
      sound.play('lose');
    },
    stop() {},
    press(button, repeat) {
      if (!repeat && (button === 'start' || button === 'a')) next();
    },
  };
}
