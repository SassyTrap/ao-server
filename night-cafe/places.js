// Where you can stand, what you look at from there, and what you can choose. Plain data: change a line to change the building's choices.
//   at: x, z   f: floor height   look: the point you face   eye: eye height (1.6 standing)   fov: zoom for close looks   tall: zoom on an upright phone
//   to: [place, label]           walk there. Places marked `near` are a step or a seat away, so you glide instead of walking
//   do: [action, ...]            use something (see ACTS)
// Every place must offer 2 to 5 choices. After changing a place, run `node routes.mjs`; it checks that and finds the walking routes.
export const F2 = 4, START = 'patio';
const G = 0, U = F2;
export const PLACES = {
  // ---- outside and front of house ----
  patio: { n: 'Front patio', at: [0, 14.3], tall: 1.08, look: [0, 1.95, 11.6], to: [['vestibule', 'Go inside'], ['street', 'Look at the street'], ['patioSeat', 'Sit at the table']] },
  street: { n: 'Front patio', near: 1, at: [1, 14], look: [4.4, 2.3, 24], to: [['patio', 'Turn back to the doors'], ['patioSeat', 'Sit at the table']] },
  patioSeat: { n: 'Patio table', near: 1, at: [-2.2, 13.6], eye: 1.2, look: [1.5, 1.7, 12.2], to: [['patio', 'Stand up'], ['street', 'Go to the railing']] },
  vestibule: { n: 'Entrance', at: [0, 10.4], look: [.3, 1.5, 4], to: [['hall', 'Walk in'], ['rules', 'Read the house rules'], ['patio', 'Go outside']] },
  rules: { n: 'House rules', near: 1, at: [1.05, 10.45], look: [1.5, 1.24, 9.7], fov: .8, to: [['hall', 'Walk in'], ['vestibule', 'Step back']] },
  hall: { n: 'Main seating', at: [.3, 8.1], look: [.2, 1.9, 1], to: [['counter', 'Go to the counter'], ['stagefront', 'Go to the stage'], ['booths', 'Go to the booths'], ['vestibule', 'Head for the front doors']], do: ['l1'] },
  counter: { n: 'Order counter', at: [.5, 4.75], look: [.5, 1.75, -.4], to: [['stool', 'Sit on a stool'], ['menu', 'Read the menu'], ['hall', 'Back to main seating'], ['sidebooths', 'Go round to the side booths']], do: ['bell'] },
  stool: { n: 'Order counter', near: 1, at: [-.15, 3.72], eye: 1.35, look: [-.9, 1.45, -.4], to: [['counter', 'Stand up'], ['menu', 'Read the menu']], do: ['bell'] },
  menu: { n: 'The menu', near: 1, at: [1.95, 4], look: [1.95, 2.72, -.4], fov: .8, to: [['counter', 'Step back'], ['stool', 'Sit on a stool']] },
  booths: { n: 'Window booths', at: [-6, 8.2], look: [-7.7, 1.15, 10.6], to: [['boothSeat', 'Sit in a booth'], ['stairs', 'Go to the stairs'], ['hall', 'Back to main seating']] },
  boothSeat: { n: 'Window booth', near: 1, at: [-6.75, 10.3], eye: 1.2, look: [-9.2, 1.25, 10.7], to: [['booths', 'Stand up'], ['boothWindow', 'Look out of the window']] },
  boothWindow: { n: 'Window booth', near: 1, at: [-6.75, 10.3], eye: 1.2, look: [-7.9, 1.6, 13], to: [['boothSeat', 'Look back at the table'], ['booths', 'Stand up']] },
  sidebooths: { n: 'Side booths', at: [6, -1.7], look: [8.8, 1.45, -2.5], to: [['sideSeat', 'Sit in a booth'], ['stagedoor', 'Go to the backstage door'], ['counter', 'Go to the counter'], ['lobby', 'Enter the staff hallway']] },
  sideSeat: { n: 'Side booth', near: 1, at: [8.15, -2.4], eye: 1.2, look: [3.8, 1.5, 1.4], to: [['sidebooths', 'Stand up'], ['stagedoor', 'Go to the backstage door']] },

  // ---- main stage ----
  stagefront: { n: 'Main stage', at: [5.1, 7.1], look: [10.5, 1.75, 6.95], to: [['onstage', 'Step onto the stage'], ['stagedoor', 'Go to the backstage door'], ['hall', 'Back to main seating']] },
  onstage: { n: 'On the main stage', at: [9.5, 6.1], look: [3, 1.75, 7.4], to: [['backdrop', 'Look at the backdrop'], ['stagefront', 'Step down']], do: ['mic', 'bow'] },
  backdrop: { n: 'On the main stage', near: 1, at: [9.1, 6.6], look: [12.3, 2.05, 6.6], to: [['onstage', 'Face the seats'], ['stagefront', 'Step down']], do: ['music'] },
  stagedoor: { n: 'Backstage door', at: [7.45, 1.5], look: [8.9, 1.5, 1.35], to: [['backstage', 'Go backstage'], ['stagefront', 'Go to the stage'], ['sidebooths', 'Go to the side booths']], do: ['stage'] },
  backstage: { n: 'Backstage', at: [10.6, .55], look: [9.9, 1.4, 2.2], to: [['mirror', 'Sit at the mirror'], ['stagedoor', 'Go out by the stage'], ['lockers', 'Go to the staff lockers']] },
  mirror: { n: 'Dressing table', near: 1, at: [9.7, 1.15], eye: 1.35, look: [9.7, 1.4, 2.2], to: [['backstage', 'Stand up'], ['stagedoor', 'Go out by the stage']] },

  // ---- staff side, ground floor ----
  lockers: { n: 'Staff lockers', at: [10.5, -3.3], look: [12.4, 1.25, -2.3], to: [['backstage', 'Go backstage'], ['lobby', 'Enter the staff hallway']], do: ['locker'] },
  lobby: { n: 'Staff hallway', at: [6.3, -5.8], look: [5.7, 1.45, -7], to: [['cleaning', 'Cleaning closet'], ['storage', 'Storage room'], ['hallway', 'Walk down the hallway'], ['lockers', 'Go to the staff lockers'], ['sidebooths', 'Go out to the side booths']] },
  storage: { n: 'Storage room', at: [8.2, -7.95], look: [10.3, 1, -10.4], to: [['lobby', 'Back to the hallway']], do: ['crate'] },
  cleaning: { n: 'Cleaning closet', at: [5.5, -7.7], look: [5.7, .95, -11.2], to: [['lobby', 'Back to the hallway']], do: ['bucket'] },
  hallway: { n: 'Staff hallway', at: [2.6, -6.7], look: [0, 1.5, -6.35], to: [['kitchen', 'Go into the kitchen'], ['breakroom', 'Go into the break room'], ['nook', 'Go to the closet'], ['lobby', 'Walk up the hallway']] },
  nook: { n: 'Closet nook', at: [1.75, -9.7], look: [1.75, 1.35, -11.2], to: [['hallway', 'Back to the hallway'], ['breakroom', 'Go into the break room']], do: ['closet'] },
  breakroom: { n: 'Break room', at: [-.65, -8.85], look: [-6.5, 1.15, -10], to: [['breakSeat', 'Sit at a table'], ['arcade', 'Go to the arcade machine'], ['hallway', 'Back to the hallway']], do: ['snack'] },
  breakSeat: { n: 'Break room table', near: 1, at: [-1.6, -9.2], eye: 1.2, look: [-3.4, 1.5, -11.6], to: [['breakroom', 'Stand up'], ['arcade', 'Go to the arcade machine']] },
  arcade: { n: 'Arcade machine', at: [-6.95, -11.02], look: [-8.05, 1.3, -11.02], to: [['breakroom', 'Back across the room']], do: ['arcade'] },

  // ---- behind the counter ----
  kitchen: { n: 'Kitchen', at: [-1.1, -2.3], look: [-5, 1.3, -2.2], to: [['bar', 'Go behind the counter'], ['sink', 'Go to the sinks'], ['hallway', 'Go to the staff hallway'], ['drivethru', 'Go to the drive-thru']], do: ['stove'] },
  sink: { n: 'Dishwashing', at: [-4.4, -5.75], look: [-4.4, 1.05, -7], to: [['kitchen', 'Back to the kitchen'], ['drivethru', 'Go to the drive-thru']], do: ['tap'] },
  bar: { n: 'Behind the counter', at: [-2.4, 1.3], look: [-5, 1.3, -.1], to: [['till', 'Go to the till'], ['barView', 'Look out at the café'], ['kitchen', 'Go into the kitchen']], do: ['steam'] },
  barView: { n: 'Behind the counter', near: 1, at: [-1.5, 1.4], look: [-1, 1.65, 7], to: [['bar', 'Turn to the coffee machine'], ['till', 'Go to the till']], do: ['bell'] },
  till: { n: 'Order tills', at: [2.95, 1.35], look: [4, 1.3, 1.25], to: [['bar', 'Go to the coffee machine'], ['kitchen', 'Go into the kitchen']], do: ['till'] },
  drivethru: { n: 'Drive-thru', at: [-10.7, -2.7], look: [-12.7, 1.5, -2.1], to: [['liftG', 'Go to the service lift'], ['kitchen', 'Go into the kitchen']], do: ['headset'] },
  liftG: { n: 'Service lift, ground floor', at: [-10.6, -5.9], look: [-10.6, 1.45, -9], to: [['carG', 'Get in the lift'], ['drivethru', 'Go to the drive-thru'], ['kitchen', 'Go into the kitchen']], do: ['delivery'] },
  carG: { n: 'Inside the lift', at: [-10.6, -9.7], look: [-10.35, 1.5, -5], to: [['liftG', 'Step out']], do: ['lift'] },

  // ---- stairs ----
  stairs: { n: 'Foot of the stairs', at: [-11.4, 7.75], look: [-11.6, 1.75, 3.6], to: [['landing', 'Climb the stairs'], ['booths', 'Go to the booths']], do: ['fire'] },
  landing: { n: 'Stair landing', f: 2, at: [-10.7, 2.75], look: [-10.65, 3.05, 1.2], to: [['upstairs', 'Go up'], ['stairs', 'Go down']] },

  // ---- upstairs, front ----
  upstairs: { n: 'Top of the stairs', f: U, at: [-8.9, 7.7], look: [-3.5, 5.3, 6.4], to: [['balcony', 'Walk along the balcony'], ['study', 'Go into the study area'], ['restlobby', 'Go to the restrooms'], ['landing', 'Go down the stairs']], do: ['l2'] },
  balcony: { n: 'Balcony', f: U, at: [-.18, 7.4], look: [-.2, 3.4, 1], to: [['balconySeat', 'Sit by the railing'], ['desks', 'Go into the study area'], ['lounge', 'Go to the lounge'], ['smallstage', 'Go to the small stage'], ['upstairs', 'Go to the stairs']] },
  balconySeat: { n: 'Balcony armchair', near: 1, f: U, at: [.7, 6.5], eye: 1.2, look: [-.6, 4.3, 1], to: [['balcony', 'Stand up'], ['lounge', 'Go to the lounge']] },
  study: { n: 'Quiet study area', f: U, at: [-7.3, 10.3], look: [-3.4, 5.1, 12.2], to: [['windowbar', 'Go to the windows'], ['desks', 'Go to the desks'], ['upstairs', 'Go to the stairs']] },
  windowbar: { n: 'Study windows', f: U, at: [-1.95, 13.1], look: [-3.2, 5.45, 15], to: [['windowSeat', 'Sit at the window'], ['desks', 'Go to the desks'], ['study', 'Go to the bookshelves']] },
  windowSeat: { n: 'Study windows', near: 1, f: U, at: [-2.6, 13.92], eye: 1.4, look: [-2.2, 5.3, 20], to: [['windowbar', 'Stand up'], ['desks', 'Go to the desks']] },
  desks: { n: 'Study desks', f: U, at: [-.6, 11.95], look: [1.4, 4.95, 12.3], to: [['deskSeat', 'Sit at a desk'], ['windowbar', 'Go to the windows'], ['study', 'Go to the bookshelves'], ['balcony', 'Go to the balcony']] },
  deskSeat: { n: 'Study desk', near: 1, f: U, at: [.8, 11.75], eye: 1.2, look: [1.1, 4.95, 10.3], to: [['desks', 'Stand up'], ['balcony', 'Go to the balcony']] },
  lounge: { n: 'Upper lounge', f: U, at: [7.45, 4.6], look: [9.5, 5.55, -.4], to: [['sofa', 'Sit on the sofa'], ['security', 'Go to the security office'], ['smallstage', 'Go to the small stage'], ['balcony', 'Go to the balcony']], do: ['l2b'] },
  sofa: { n: 'Lounge sofa', near: 1, f: U, at: [11.8, 2.2], eye: 1.2, look: [8, 5, 2.6], to: [['lounge', 'Stand up'], ['smallstage', 'Go to the small stage']] },
  smallstage: { n: 'Small stage', f: U, at: [6.6, 7.7], look: [12.2, 5.25, 12.4], to: [['onsmall', 'Step onto the stage'], ['lounge', 'Go to the lounge'], ['balcony', 'Go to the balcony']] },
  onsmall: { n: 'On the small stage', f: U, at: [10.6, 12.4], look: [5.6, 5.1, 8.4], to: [['smallstage', 'Step down'], ['smallback', 'Look at the backdrop']], do: ['bow2'] },
  smallback: { n: 'On the small stage', near: 1, f: U, at: [9.6, 12.35], look: [12.4, 5.75, 12.35], to: [['onsmall', 'Face the seats'], ['smallstage', 'Step down']] },
  restlobby: { n: 'Restrooms', f: U, at: [-7.3, .55], look: [-7.3, 5.6, -1.8], to: [['mens', 'Men’s room'], ['womens', 'Women’s room'], ['upstairs', 'Go to the stairs']] },
  mens: { n: 'Men’s room', f: U, at: [-4.7, -2.3], look: [-5.4, 5.3, -4.7], to: [['restlobby', 'Go out']], do: ['tapM', 'flushM'] },
  womens: { n: 'Women’s room', f: U, at: [-10.5, -1.5], look: [-12.6, 5.3, -.9], to: [['restlobby', 'Go out']], do: ['tapW', 'flushW'] },

  // ---- upstairs, staff side ----
  security: { n: 'Security office', f: U, at: [7, -1.7], look: [9.3, 5.25, -4.4], to: [['monitors', 'Sit at the monitors'], ['racks', 'Look at the servers'], ['lounge', 'Go out to the lounge'], ['hallA', 'Go to the staff hallway']], do: ['phone'] },
  monitors: { n: 'Security monitors', near: 1, f: U, at: [9.2, -2.65], eye: 1.42, tall: 1.14, look: [9.2, 5.6, -4.5], to: [['security', 'Stand up'], ['hallA', 'Go to the staff hallway']], do: ['phone'] },
  racks: { n: 'Server racks', near: 1, f: U, at: [5.9, -2], look: [4.1, 5.15, -2], to: [['security', 'Turn back to the desk'], ['hallA', 'Go to the staff hallway']], do: ['server'] },
  hallA: { n: 'Upstairs staff hallway', f: U, at: [5.35, -5.6], look: [-3, 5.3, -6], to: [['roasty', 'Roasty’s repair bay'], ['security', 'Security office'], ['hallB', 'Walk down the hallway']] },
  hallB: { n: 'Upstairs staff hallway', f: U, at: [-.2, -5.7], look: [-3.8, 5.35, -6.6], to: [['crema', 'Crema’s testing room'], ['manager', 'Manager’s office'], ['beanie', 'Beanie’s costume room'], ['liftU', 'Go to the service lift'], ['hallA', 'Walk up the hallway']] },
  manager: { n: 'Manager’s office', f: U, at: [-1.4, -3.4], look: [1.4, 5, -2.5], to: [['managerSeat', 'Sit at the desk'], ['hallB', 'Go to the hallway']] },
  managerSeat: { n: 'Manager’s desk', near: 1, f: U, at: [1.6, -3.55], eye: 1.25, look: [1.3, 4.85, -1], to: [['manager', 'Stand up'], ['hallB', 'Go to the hallway']], do: ['drawer'] },
  roasty: { n: 'Roasty’s repair bay', f: U, at: [6.7, -8.2], look: [8.9, 5.35, -10.7], to: [['bench', 'Go to the workbench'], ['hallA', 'Go to the hallway']], do: ['hoist'] },
  bench: { n: 'Workbench', f: U, at: [11.1, -8.4], look: [12.6, 5.35, -8.4], to: [['roasty', 'Step back'], ['hallA', 'Go to the hallway']], do: ['tools'] },
  crema: { n: 'Crema’s testing room', f: U, at: [-.9, -7.75], look: [1.5, 4.75, -10], to: [['pad', 'Stand on the test pad'], ['console', 'Go to the controls'], ['hallB', 'Go to the hallway']] },
  pad: { n: 'Test pad', f: U, at: [1, -9.6], look: [3.9, 5.3, -9.6], to: [['console', 'Go to the controls'], ['crema', 'Step off']] },
  console: { n: 'Test controls', f: U, at: [2.7, -9.6], look: [3.9, 5.2, -9.6], to: [['pad', 'Stand on the test pad'], ['crema', 'Step back']], do: ['test'] },
  beanie: { n: 'Beanie’s costume room', f: U, at: [-3.7, -7.75], look: [-5.9, 5.1, -11], to: [['shelf', 'Look at the spare heads'], ['hallB', 'Go to the hallway']], do: ['sew'] },
  shelf: { n: 'Spare heads', f: U, at: [-5.8, -9.95], look: [-5.6, 5.1, -11.3], to: [['beanie', 'Step back'], ['hallB', 'Go to the hallway']] },
  liftU: { n: 'Service lift, upper floor', f: U, at: [-10.6, -5.8], look: [-10.6, 5.45, -9], to: [['carU', 'Get in the lift'], ['hallB', 'Walk up the hallway']] },
  carU: { n: 'Inside the lift', f: U, at: [-10.6, -9.7], look: [-10.35, 5.5, -5], to: [['liftU', 'Step out']], do: ['lift'] },
};
// Things to use. p: where you look while doing it, or `use`: the name of a prop placed in cafe.js. What each one does is in main.js.
export const ACTS = {
  l1: { p: [2.33, 1.25, 9.5], light: 1, label: 'Turn the lights' }, l2: { p: [-8.46, 5.25, 5.9], light: 2, label: 'Turn the lights' }, l2b: { p: [5.6, 5.25, -.41], light: 2, label: 'Turn the lights' }, stage: { use: 'stage', light: 3, label: 'Turn the stage lights' },
  bell: { use: 'bell', label: 'Ring the bell' }, mic: { p: [8.7, 1.88, 6.95], label: 'Tap the microphone' }, bow: { label: 'Take a bow' }, bow2: { label: 'Take a bow' }, music: { use: 'music', label: 'Wind the music box' },
  locker: { p: [12.1, 1.2, -2.6], label: 'Open a locker' }, crate: { p: [9.6, .5, -8.8], label: 'Knock on a crate' }, bucket: { p: [6.3, .3, -10.9], label: 'Kick the bucket' }, closet: { p: [1.75, 1.1, -10.9], label: 'Try the closet doors' }, snack: { p: [-2, 1.2, -8.2], label: 'Use the vending machine' }, arcade: { use: 'arcade', label: 'Press start' },
  stove: { p: [-5.2, 1, -.95], label: 'Light the stove' }, tap: { p: [-4.4, 1.1, -6.95], label: 'Run the tap' }, steam: { use: 'steam', label: 'Make an espresso' }, till: { p: [4, 1.3, 1.7], label: 'Open the till' }, headset: { p: [-12.2, 1.05, -1], label: 'Put on the headset' }, delivery: { p: [-12.7, 1.1, -6.4], label: 'Try the delivery door' }, lift: { use: 'lift', label: 'Ride the lift' }, fire: { p: [-12.7, 1.1, 8.3], label: 'Try the fire exit' },
  tapM: { p: [-5.5, 4.95, -4.45], label: 'Run the tap' }, flushM: { p: [-4.35, 4.6, -4.4], label: 'Flush a toilet' }, tapW: { p: [-12.4, 4.95, -1.4], label: 'Run the tap' }, flushW: { p: [-11.1, 4.6, -4.4], label: 'Flush a toilet' },
  phone: { use: 'phone', label: 'Pick up the phone' }, server: { p: [4.3, 5.2, -2], label: 'Restart a server' }, drawer: { p: [.95, 4.45, -2.7], label: 'Open a drawer' }, hoist: { p: [8.9, 6, -10.7], label: 'Test the hoist' }, tools: { p: [12.2, 5, -8.1], label: 'Spin a gear' }, test: { p: [3.65, 4.98, -9.6], label: 'Run a test' }, sew: { p: [-2.85, 4.95, -10], label: 'Run the sewing machine' },
};
