import type { Tool } from '@/data/types';

const meta = {
  slug: 'roof-pitch-calculator',
  title: 'Roof Pitch Calculator: Angle, Rafter Length & Roof Area',
  h1: 'Roof Pitch Calculator',
  description:
    'Find roof pitch, angle and slope from rise and run, an angle or a rafter, then the rafter length, roof area and shingle squares. Measure with your phone too.',
  summary: 'Roof pitch, angle, rafter length and roof area from what you know.',
  category: 'construction',
  icon: 'house',
  updated: '2026-12-25',
  added: '2026-12-25',
  popularity: 7,
  keywords: [
    'roof pitch',
    'roof slope',
    'roof angle',
    'pitch to degrees',
    'rise over run',
    'rafter length',
    'rafter calculator',
    'roof area',
    'roofing squares',
    'shingles',
    '6/12 pitch',
    'gable roof',
    'shed roof',
    'roofing',
    'construction',
  ],
  intro:
    'Work out a roof’s pitch, angle and slope from whichever you know: the pitch, the angle, a slope percentage, a rise and run, or a rafter and its run. Add the building’s size for the rafter length, the roof area and the squares of shingles, with the roof drawn to scale. Type feet and inches the way you measure them, or use metres, and on a phone let the phone read the angle itself. Nothing you enter leaves your browser.',
  howTo: [
    'Choose what you know: the pitch, the angle, the slope as a percentage, a rise and run, or a rafter and its run.',
    'Type it as you measured it, such as 7′ 6″ or 7 1/2, or switch to metres. On a phone you can measure the angle with the phone instead.',
    'Open Building size for the width, the length, the overhang, the roof shape and a waste allowance.',
    'Read the pitch, the angle, the slope factor, the rafter length and the roof area, with the roof drawn to scale.',
    'Tap a pitch in the table of common pitches to try it instead.',
  ],
  faqs: [
    {
      q: 'How do I work out the pitch of a roof?',
      a: 'Divide the rise by the run and multiply by 12. A roof that rises 7 ft 6 in over a 15 ft run rises 0.5 ft for each foot across, so it is 6 in 12. To measure it, rest one end of a level on the roof, hold the level flat and measure straight down from its 12-inch mark to the roof: that distance is the rise for 12 of run. Do it from a ladder at the eaves, or on a rafter in the attic, rather than on the roof.',
    },
    {
      q: 'How do I convert roof pitch to degrees?',
      a: 'The angle is the arctangent of the rise divided by the run. For 6 in 12 that is atan(6 ÷ 12) = 26.57°. The other way round, 12 × tan(30°) = 6.93, so a 30° roof is close to 7 in 12. The table on this page lists the angles from 1 in 12 to 12 in 12.',
    },
    {
      q: 'What is the minimum pitch for asphalt shingles?',
      a: '2 in 12 under the International Residential Code (section R905.2.2), which also asks for two layers of underlayment from 2 in 12 up to 4 in 12. A roof below 2 in 12 needs a covering made for low slopes. Places adopt the code with their own changes, so check with your building department.',
    },
    {
      q: 'How do I calculate the length of a rafter?',
      a: 'Add the overhang to the run, both measured level, and multiply by the slope factor, √(rise² + run²) ÷ run. On a 30 ft wide gable at 6 in 12 each rafter runs 15 ft, so with a 1 ft overhang it is 16 ft × 1.1180 = 17.89 ft, or 17 ft 10 5/8 in. That is a line length: allow for the ridge board and the cuts before you buy lumber.',
    },
    {
      q: 'How many squares of shingles do I need?',
      a: 'Work out the roof’s area, add a waste allowance and divide by 100, because one square covers 100 sq ft. A 30 × 40 ft building with a 6 in 12 gable roof and 1 ft overhangs has 2 × 17.89 ft × 42 ft = 1,502.6 sq ft of roof. With 10% for waste that is 1,652.9 sq ft, or 16.5 squares. Shingles come in bundles, so check the wrapper for how much each covers and round up.',
    },
    {
      q: 'What is the difference between roof pitch and slope?',
      a: 'On site they mean the same thing: the rise for 12 of run, such as 6 in 12, which is what this page uses. In older books pitch is the rise divided by the full span instead, so a 6 in 12 roof, rising 6 ft over a 24 ft span, is a 1/4 pitch, and 12 in 12 is a 1/2 pitch. The page explains the old meaning but never uses it in its maths.',
    },
    {
      q: 'Can I measure the pitch with my phone?',
      a: 'Yes, roughly. On a phone, tap Measure with your phone, zero it on something you know is level, then lay it flat on a rafter in the attic or on a straight board along the roof. It averages the motion-sensor readings from just before your tap, and the readings stay on the phone. A case or a camera bump tips the phone, which zeroing takes out; still, check the result with a level before you cut.',
    },
  ],
  disclaimer:
    'Results are estimates for planning. Check your measurements on site, and your local building code, before you cut, build or order materials. Codes differ from place to place.',
} satisfies Tool;

export default meta;
