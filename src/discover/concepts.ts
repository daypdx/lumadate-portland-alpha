export type Category =
  | 'books'
  | 'records'
  | 'art'
  | 'games'
  | 'park'
  | 'coffee'
  | 'food'
  | 'dessert'
  | 'film'
  | 'performance'
  | 'shop'
  | 'other'

// Time together, not a show length or a promise of entry. Each prompt also works outside the venue.
export const concepts: {
  id: string
  title: string
  prompt: string
  category: Category
  minutes: number
}[] = [
  {
    id: 'sidewalk-library',
    category: 'books',
    minutes: 25,
    title: 'A little library for two',
    prompt:
      'Imagine the little book box on a Portland side street is just for you two. What would you leave for your date at age twelve? Tell them which page you’d mark.',
  },
  {
    id: 'burnside-poem',
    category: 'books',
    minutes: 20,
    title: 'Last bus down Burnside',
    prompt:
      'Gather a few book titles from memory or spines in sight. Say them in different orders until they sound like a poem about missing the last bus home.',
  },
  {
    id: 'pocket-zine',
    category: 'books',
    minutes: 30,
    title: 'A zine for new neighbors',
    prompt:
      'Trade Portland survival tips, like how to keep a bike seat dry. Plan a pocket zine out loud. You explain a trick in three steps while your date describes the cartoons.',
  },
  {
    id: 'river-ending',
    category: 'books',
    minutes: 30,
    title: 'Rewrite the river crossing',
    prompt:
      'Retell a favorite story up to the first big decision. Drop the hero on the far bank of the Willamette and let your date finish it. How close did they get?',
  },
  {
    id: 'shelf-talkers',
    category: 'books',
    minutes: 35,
    title: 'Staff picks, off the clock',
    prompt:
      'Give each other a bookseller’s challenge: “I want a book for a foggy weekend on the coast, but I hate mysteries.” Pitch two picks from the shelves or from memory.',
  },

  {
    id: 'river-mixtape',
    category: 'records',
    minutes: 35,
    title: 'A side east, B side west',
    prompt:
      'Pick three songs apiece, from sleeves in sight or from memory. You get Portland’s east side, your date the west. Sequence your mixtape so your favorite tracks meet on the bridge.',
  },
  {
    id: 'used-bin',
    category: 'records',
    minutes: 25,
    title: 'Back in the used bin',
    prompt:
      'Picture your teenage record collection in a secondhand bin here. Which album would you rescue first? Describe the room where you used to play it.',
  },
  {
    id: 'radio-dedication',
    category: 'records',
    minutes: 20,
    title: 'The late shift at KBOO',
    prompt:
      'Play community radio host for an audience of one. Take a ridiculous request from your date, then introduce a song that fits and sneak a real compliment into the dedication.',
  },
  {
    id: 'field-recording',
    category: 'records',
    minutes: 20,
    title: 'The streetcar remix',
    prompt:
      'Listen for a repeating sound nearby or borrow the Portland streetcar bell from memory. Tap its rhythm on your knee. Can your date add a bass line and keep both parts going?',
  },

  {
    id: 'first-thursday',
    category: 'art',
    minutes: 30,
    title: 'Two takes on the same piece',
    prompt:
      'Choose a piece of art or a design you can both see. Look quietly for a minute, then trade first impressions. Point out the detail that might change your date’s mind.',
  },
  {
    id: 'bungalow-paint',
    category: 'art',
    minutes: 25,
    title: 'Paint a Portland bungalow',
    prompt:
      'Pull a house color and a trim color from your surroundings. Your date gets the front door. Give the swatches names worthy of a paint store, like Sidewalk Plum.',
  },
  {
    id: 'air-sketch',
    category: 'art',
    minutes: 20,
    title: 'One line, no pencil',
    prompt:
      'Trace a Portland silhouette in the air in one continuous line. Try a bridge or a mountain first. Trade turns and see how few curves give the answer away.',
  },
  {
    id: 'mural-secret',
    category: 'art',
    minutes: 30,
    title: 'Hide a secret in a mural',
    prompt:
      'Design a mural for this block. One of you describes the picture a bus rider would see in passing. The other hides a tiny reference to your date for people up close.',
  },
  {
    id: 'tiny-exhibit',
    category: 'art',
    minutes: 25,
    title: 'Museum of small things',
    prompt:
      'Curate a tiny Portland exhibit right where you are. Take turns giving an ordinary detail, like chipped paint, a very serious museum label. Find a title that ties the pair together.',
  },

  {
    id: 'bridge-tokens',
    category: 'games',
    minutes: 20,
    title: 'Last bike over the bridge',
    prompt:
      'Picture eleven bikes at the Hawthorne Bridge. Once the span is down, take turns sending one, two or three across. Last bike wins. Switch starters and try to crack the trick.',
  },
  {
    id: 'rose-parade',
    category: 'games',
    minutes: 20,
    title: 'The runaway Rose Parade',
    prompt:
      'Start a parade with one absurd float. Your date repeats it and adds another. Keep reciting the whole lineup in order until someone forgets where the giant slug goes.',
  },
  {
    id: 'cart-detective',
    category: 'games',
    minutes: 25,
    title: 'Food cart detective',
    prompt:
      'Think of a dish you’d hunt down at a Portland cart pod. Your date gets ten yes-or-no questions to name it, but can’t ask about ingredients. Swap roles after the reveal.',
  },
  {
    id: 'pinball-words',
    category: 'games',
    minutes: 20,
    title: 'Word pinball',
    prompt:
      'Start with “Portland.” Bounce back a word starting with its last letter, like “doughnut,” and keep a rally going without repeats. A local street name earns you a free pass.',
  },

  {
    id: 'sound-map',
    category: 'park',
    minutes: 20,
    title: 'Where does the city end?',
    prompt:
      'Take a quiet minute. One of you listens for the farthest sound, the other for the closest. Compare, then swap. How far away does downtown Portland sound from here?',
  },
  {
    id: 'moss-safari',
    category: 'park',
    minutes: 30,
    title: 'A safari at moss level',
    prompt:
      'Find the smallest patch of green you can see. Give your date a nature tour from a slug’s point of view. Where would you camp out through a week of drizzle?',
  },
  {
    id: 'sunbreak',
    category: 'park',
    minutes: 20,
    title: 'The sunbreak report',
    prompt:
      'Study a slice of sky together. Predict what the light will do by the end of your date. Between checks, trade stories about times Portland weather changed your plans for the better.',
  },
  {
    id: 'park-postcard',
    category: 'park',
    minutes: 25,
    title: 'Wish you were here',
    prompt:
      'Pick someone you’d love to show around Portland. Describe the view for the front of their postcard. Your date supplies the message on the back, right down to the P.S.',
  },
  {
    id: 'crow-census',
    category: 'park',
    minutes: 30,
    title: 'Crow’s-eye view',
    prompt:
      'Watch for birds from where you are. Even if the crows are off downtown, you can pick out a perch apiece. Which offers the best lookout, and where would you fly next?',
  },
  {
    id: 'future-marker',
    category: 'park',
    minutes: 25,
    title: 'On this spot in Portland',
    prompt:
      'Pick something here you hope will still be around in fifty years. Take turns dictating a historic marker for it. Include one tiny thing that happened here today.',
  },

  {
    id: 'coffee-notes',
    category: 'coffee',
    minutes: 20,
    title: 'Notes of wet cedar',
    prompt:
      'Give a place you love the Portland coffee bag treatment. Describe it in three tasting notes, like wet cedar, campfire and a hint of marshmallow. Let your date guess the place.',
  },
  {
    id: 'early-shift',
    category: 'coffee',
    minutes: 25,
    title: 'Before the first cup',
    prompt:
      'Talk each other through a real morning, starting with the alarm. Now give yourselves a spare half hour before the first MAX ride. What little ritual would you want to share?',
  },
  {
    id: 'cafe-regulars',
    category: 'coffee',
    minutes: 25,
    title: 'Your usual?',
    prompt:
      'Trade stories about a café or corner spot where someone knew you, or where you wished they did. What should a Portland barista remember about you besides your drink?',
  },
  {
    id: 'latte-art',
    category: 'coffee',
    minutes: 20,
    title: 'Latte art in slow motion',
    prompt:
      'Pretend you’re teaching a Portland latte art class. Talk your date through pouring a fern or a lopsided rose with an imaginary pitcher. Mirror each other’s hands, then switch teachers.',
  },

  {
    id: 'cart-pod',
    category: 'food',
    minutes: 30,
    title: 'Open a two-cart pod',
    prompt:
      'You each get a cart and one dish you could happily eat every week. Negotiate a joint special that uses something from both carts. Who gets stuck with the dishes?',
  },
  {
    id: 'market-basket',
    category: 'food',
    minutes: 25,
    title: 'The Saturday market basket',
    prompt:
      'Give your date a surprise ingredient from an imaginary Oregon farm stand. They talk you through dinner using what they remember having at home. Switch cooks for leftovers.',
  },
  {
    id: 'potluck',
    category: 'food',
    minutes: 30,
    title: 'The block party potluck',
    prompt:
      'Talk your date through a dish you’d bring to a Portland block party. Have them teach it back from memory. Which step would the person who taught you insist on doing differently?',
  },
  {
    id: 'brunch-line',
    category: 'food',
    minutes: 20,
    title: 'Worth the brunch line?',
    prompt:
      'Put two beloved breakfasts head to head. As the imaginary Portland brunch line grows, call out how long you’d wait for each. Tell the story of the meal you’d wait longest for.',
  },

  {
    id: 'berry-jury',
    category: 'dessert',
    minutes: 20,
    title: 'The marionberry pie trial',
    prompt:
      'Take opposite sides on a serious Oregon question: does marionberry pie need a top crust? Make your cases, switch sides for closing arguments and settle on a verdict.',
  },
  {
    id: 'scoop-shop',
    category: 'dessert',
    minutes: 25,
    title: 'A scoop named after you',
    prompt:
      'Invent a Portland ice cream flavor for each other. Give it a base and a surprise halfway through. Explain which small thing about your date inspired the mix-in.',
  },
  {
    id: 'birthday-rewind',
    category: 'dessert',
    minutes: 30,
    title: 'Birthday cake rewind',
    prompt:
      'Reconstruct a birthday treat you still remember, down to the frosting or the box. Your date gets to plan the Portland edition. Where would you celebrate, and who gets the corner piece?',
  },
  {
    id: 'dozen',
    category: 'dessert',
    minutes: 20,
    title: 'The last maple bar',
    prompt:
      'Pack an imaginary dozen doughnuts for a Portland bike ride. Alternate picks, no repeats. Now the box only holds six. Trade and bargain until you both like the lineup.',
  },

  {
    id: 'stop-motion',
    category: 'film',
    minutes: 25,
    title: 'A tiny stop-motion chase',
    prompt:
      'Make a Portland stop-motion short with your hands. One hand is a runaway umbrella, the other gives chase. Freeze after each tiny move. Your date calls the cuts and directs the ending.',
  },
  {
    id: 'location-scout',
    category: 'film',
    minutes: 25,
    title: 'Portland plays itself',
    prompt:
      'Frame an opening shot here without a camera. Your date has to make the same view work for a romance and a thriller. What moves into the frame first in each version?',
  },
  {
    id: 'double-feature',
    category: 'film',
    minutes: 30,
    title: 'Video store double bill',
    prompt:
      'Pick one old favorite apiece for a Portland neighborhood cinema. Find the strangest real connection between the films and use it to introduce your double feature.',
  },
  {
    id: 'foley',
    category: 'film',
    minutes: 20,
    title: 'Sound effects on the MAX',
    prompt:
      'Narrate a silent film about a pie trying to catch a MAX train. Your date supplies quiet sound effects. Switch jobs when the doors close and find out where the pie is headed.',
  },

  {
    id: 'improv',
    category: 'performance',
    minutes: 20,
    title: 'The bridge was up',
    prompt:
      'Start an apology for being late with “The bridge was up.” Your date plays a very curious friend. Keep answering their questions until you’ve explained why you were on the boat.',
  },
  {
    id: 'rose-city-verse',
    category: 'performance',
    minutes: 25,
    title: 'A two-person open mic',
    prompt:
      'Pick a Portland street name as a refrain. Trade short lines about your day, slipping the refrain in whenever the other person pauses. Finish with a line you can say together.',
  },
  {
    id: 'backstage',
    category: 'performance',
    minutes: 25,
    title: 'Five minutes to curtain',
    prompt:
      'Imagine the lead in a Portland play has lost their voice. One of you silently acts out a confession. The other supplies increasingly unlikely subtitles. Then swap.',
  },
  {
    id: 'encore',
    category: 'performance',
    minutes: 20,
    title: 'Bring down the house',
    prompt:
      'Give your date the kind of introduction you’d hear at a packed Portland club, but for an everyday talent you’ve noticed. They get an acceptance speech and one wildly specific thank-you.',
  },

  {
    id: 'vintage-fit',
    category: 'shop',
    minutes: 25,
    title: 'The vintage time machine',
    prompt:
      'Describe the outfit you wore when you first felt cool. Your date brings one piece back into style, borrowing a color or pattern they can see right here to finish the look.',
  },
  {
    id: 'repair-cafe',
    category: 'shop',
    minutes: 25,
    title: 'Repair café confessions',
    prompt:
      'What battered thing would you haul to a Portland repair café rather than replace? Tell your date how it got its worst scar. Together, dream up a fix that leaves the good part showing.',
  },
  {
    id: 'souvenir',
    category: 'shop',
    minutes: 20,
    title: 'Beyond the airport carpet',
    prompt:
      'Nominate a pattern you can see that deserves the PDX carpet treatment. Your date turns it into a souvenir you’d actually use. Who back home would recognize the reference?',
  },
  {
    id: 'swap-meet',
    category: 'shop',
    minutes: 30,
    title: 'The no-cash swap meet',
    prompt:
      'Imagine a Portland swap meet where the only currency is time. What could you teach in an afternoon? Make a trade and give each other a quick first lesson.',
  },
]

export const profiles: Record<string, { name: string; hint: string }> = {
  hawthorne: {
    name: 'Hawthorne',
    hint: 'Start with a record sleeve or a vintage find. What would you have loved at sixteen?',
  },
  pearl: {
    name: 'Pearl District',
    hint: 'Pair a bookish detour off Burnside with a closer look at the old warehouse blocks.',
  },
  alberta: {
    name: 'Alberta Arts District',
    hint: 'Pick a color in a mural and see where it turns up next along Alberta.',
  },
  parks: {
    name: 'Portland parks',
    hint: 'Choose a patch of green that suits you both. A whole date can fit in one spot.',
  },
}

// Match within one district only. Aliases are observed OSM names, not search keywords.
// Powell’s blocked automated reads. Operator pages checked as archived on October 22 and 27, 2026:
// https://web.archive.org/web/20261022160759/https://www.powells.com/info/about-us/
// https://web.archive.org/web/20261027200735/https://www.powells.com/bookstore
export const independents: {
  area: string
  name: string
  url: string
  reason: string
  aliases: string[]
}[] = [
  {
    area: 'hawthorne',
    name: 'Jackpot Records',
    aliases: [],
    url: 'https://jackpotrecords.com/pages/about-us',
    reason: 'Jackpot describes its Hawthorne record shop and label as independent.',
  },
  {
    area: 'hawthorne',
    name: 'Powell’s Books on Hawthorne',
    aliases: [],
    url: 'https://www.powells.com/info/about-us/',
    reason:
      'This is the Hawthorne branch of Powell’s, a third-generation family business in Portland.',
  },
  {
    area: 'hawthorne',
    name: 'Backstory Books and Yarn',
    aliases: [],
    url: 'https://www.backstorybooksandyarn.com/',
    reason:
      'Backstory identifies itself as an independent, woman-owned book and yarn shop on Hawthorne.',
  },
  {
    area: 'hawthorne',
    name: 'Fried Egg I’m In Love',
    aliases: [],
    url: 'https://www.friedegglove.com/reservations',
    reason:
      'The restaurant traces its roots to a Hawthorne cart and names cofounder Jace Krause as its sole proprietor in 2017.',
  },

  {
    area: 'pearl',
    name: 'Powell’s City of Books',
    aliases: [],
    url: 'https://www.powells.com/info/about-us/',
    reason:
      'The Burnside flagship belongs to Powell’s, Portland’s independent bookseller run by the Powell family.',
  },
  {
    area: 'pearl',
    name: 'Blackfish Gallery',
    aliases: [],
    url: 'https://www.blackfish.com/about',
    reason: 'The artists own and run this Pearl District gallery on NW Everett.',
  },
  {
    area: 'pearl',
    name: 'Waterstone Gallery',
    aliases: [],
    url: 'https://waterstonegallery.com/apply',
    reason:
      'Waterstone’s member artists own the gallery and share the work of running it as a cooperative.',
  },
  {
    area: 'pearl',
    name: 'Andina',
    aliases: [],
    url: 'https://www.andinarestaurant.com/about',
    reason:
      'The family behind this Portland Peruvian restaurant says it still owns and operates Andina.',
  },

  {
    area: 'alberta',
    name: 'Green Bean Books',
    aliases: [],
    url: 'https://www.greenbeanbookspdx.com/about.html',
    reason: 'Green Bean is an independent children’s bookstore in the Alberta Arts District.',
  },
  {
    area: 'alberta',
    name: 'Tin Shed Garden Cafe',
    aliases: ['Tin Shed'],
    url: 'https://www.tinshedgardencafe.com/about',
    reason: 'This Alberta Street café identifies Janette Kaden as a co-owner.',
  },
  {
    area: 'alberta',
    name: 'Mimosa Studios',
    aliases: [],
    url: 'https://www.mimosastudios.com/our-story',
    reason: 'The family that started this Alberta Street pottery studio still owns it.',
  },
  {
    area: 'alberta',
    name: 'Collage',
    aliases: [],
    url: 'https://www.collagepdx.com/',
    reason:
      'Collage’s art supply shops, including the Alberta store, are independently owned and family operated.',
  },
]
