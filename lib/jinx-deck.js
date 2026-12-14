'use strict';
const { DECK } = require('./drawWords');
const { COUNTRIES } = require('./countries');
const { SYMBOLS } = require('./deck');

function pack(title, words) {
  return { title, words: words.split('|').map(word => {
    const [name, ...aliases] = word.split('/');
    return { name, aliases };
  }) };
}
const draw = (...categories) => DECK.filter(d => categories.includes(d.category)).map(d => d.word).join('|');
const geography = ['Asia','Africa','Europe','Americas'].map(region => ({
  title: region === 'Americas' ? 'A country in the Americas' : 'A country in ' + region,
  words: COUNTRIES.filter(c => c.region === region).map(({ name, aliases }) => ({ name, aliases }))
}));
const favourites = SYMBOLS.map(({label:name}) => ({
  name, aliases: [name.replace(/ \(.+\)$/, ''), ...({
    'Spurs': ['Tottenham','Tottenham Hotspur'], 'Koalas':['Koala'],
    'Green M&M':['Green MM'], 'Wagamama Teriyaki':['Wagamama'],
    'Smudge (Jellycat Cow)':['Smudge','Jellycat Cow'], 'A + L':['A and L']
  }[name] || [])]
}));
module.exports = [
  [
    pack('An animal', draw('animals')+'|Alpaca|Ant|Antelope|Armadillo|Bear|Beaver|Camel|Cheetah|Crocodile|Dolphin|Duck|Eagle|Fox|Frog|Goat|Gorilla|Hippo|Horse|Hyena|Jellyfish|Koala|Lion|Lizard|Llama|Monkey|Mouse|Otter|Panda|Pig|Rabbit|Rhino|Seal|Tiger|Whale|Zebra'),
    pack('A fruit', 'Apple|Apricot|Avocado|Banana|Blackberry|Blueberry|Blackcurrant|Cherry|Clementine|Coconut|Cranberry|Date|Dragon fruit|Durian|Fig|Grape|Grapefruit|Guava|Kiwi|Lemon|Lime|Lychee|Mango|Melon|Nectarine|Orange|Papaya|Passion fruit|Peach|Pear|Persimmon|Pineapple|Plum|Pomegranate|Raspberry|Strawberry|Watermelon'),
    pack('A sweet treat', 'Brownie|Baklava|Banoffee pie|Biscotti|Carrot cake|Cheesecake|Chocolate|Churros|Cookie|Crème brûlée|Cupcake|Doughnut/Donut|Éclair|Fudge|Gelato|Ice cream|Jelly|Key lime pie|Macaron|Marshmallow|Meringue|Mochi|Pancakes|Panna cotta|Profiteroles|Rice pudding|Sorbet|Sticky toffee pudding|Tiramisu|Waffle')
  ],
  geography,
  [
    pack('A stage musical', 'Aladdin|Annie|Anything Goes|Avenue Q|Billy Elliot|Cabaret|Cats|Chicago|Come From Away|Dear Evan Hansen|Dreamgirls|Evita|Frozen|Grease|Hadestown|Hairspray|Hamilton|Hello Dolly|Into the Woods|Jersey Boys|Kinky Boots|Les Misérables/Les Mis|Mamma Mia|Matilda|Miss Saigon|Moulin Rouge|Newsies|Oliver|Rent|Six|Sunset Boulevard|Sweeney Todd|The Lion King/Lion King|The Book of Mormon/Book of Mormon|The Phantom of the Opera/Phantom|Waitress|West Side Story|Wicked'),
    pack('A football club', 'Ajax|Arsenal|Aston Villa|Atlético Madrid|Barcelona|Bayern Munich|Bournemouth|Brentford|Brighton|Burnley|Chelsea|Crystal Palace|Everton|Fulham|Inter Milan|Juventus|Leeds United/Leeds|Liverpool|Manchester City/Man City|Manchester United/Man Utd/Man United|Newcastle United/Newcastle|Nottingham Forest|Paris Saint-Germain/PSG|Real Madrid|Roma|Southampton|Sunderland|Tottenham Hotspur/Spurs/Tottenham|West Ham United/West Ham|Wolves/Wolverhampton Wanderers'),
    pack('A sport', 'Archery|Athletics|Badminton|Baseball|Basketball|Boxing|Cricket|Cycling|Diving|Fencing|Football/Soccer|Golf|Gymnastics|Hockey|Ice skating|Judo|Karate|Lacrosse|Netball|Padel|Rowing|Rugby|Running|Sailing|Skateboarding|Skiing|Snowboarding|Squash|Surfing|Swimming|Table tennis|Tennis|Triathlon|Volleyball|Water polo|Wrestling')
  ],
  [
    pack('A Doodle Duel object', draw('objects')),
    pack('A Doodle Duel food or drink', draw('food')),
    pack('A Doodle Duel place or nature card', draw('places','nature'))
  ],
  [{ title:'A symbol from our Dobble deck', words:favourites }]
];
