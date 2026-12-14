import * as React from 'react';
import { mount } from '@fluentui/scripts-cypress';

// Counts the requestAnimationFrame callbacks in 600 ms. At full speed that is about 36.
const countFrames = () =>
  cy.window().then(
    win =>
      new Cypress.Promise<number>(resolve => {
        let frames = 0;
        let running = true;
        const tick = () => {
          frames++;
          if (running) {
            win.requestAnimationFrame(tick);
          }
        };
        win.requestAnimationFrame(tick);
        win.setTimeout(() => {
          running = false;
          resolve(frames);
        }, 600);
      }),
  );

describe('animation frames after a failed test', () => {
  it('runs at full speed at the start of the spec file', () => {
    mount(<button>Button</button>);
    countFrames().then(frames => {
      expect(frames).to.be.greaterThan(20);
    });
  });

  it('fails on purpose, so Cypress takes a failure screenshot', () => {
    mount(<button id="fails-on-purpose">Button</button>);
    cy.get('#fails-on-purpose').then(() => {
      throw new Error('This test fails on purpose.');
    });
  });

  it('still runs at full speed after the failed test', () => {
    mount(<button>Button</button>);
    countFrames().then(frames => {
      expect(frames).to.be.greaterThan(20);
    });
  });
});
