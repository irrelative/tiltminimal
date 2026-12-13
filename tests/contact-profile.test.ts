import { expect, it } from 'vitest';
import { contactProfile } from '../src/playtest/contact-profile';
it('preserves rail, post and flipper rebound angles, speeds and spin', () => {
  expect(contactProfile()).toMatchInlineSnapshot(`
   [
     {
       "angleDegrees": 60.293,
       "frame": 11,
       "kind": "guide",
       "speed": 444.207,
       "spin": [
         11.923,
         -4.929,
       ],
     },
     {
       "angleDegrees": -9.646,
       "frame": 8,
       "kind": "post",
       "speed": 548.22,
       "spin": [
         1.529,
         -6.817,
       ],
     },
     {
       "angleDegrees": -38.698,
       "frame": 13,
       "kind": "flipper",
       "speed": 525.729,
       "spin": [
         2.243,
         13.805,
       ],
     },
   ]
 `);
});
