// Each row goes from familiar to obscure. These are game ratings, never survey percentages.
const extraPacks = [
['A US state','California|Florida|Texas|New York','Alaska|Arizona|Hawaii|Georgia|Nevada|New Jersey|Washington|Illinois|Ohio|Massachusetts|Colorado|Michigan|Pennsylvania|Indiana','Alabama|Louisiana|Oregon|Kentucky|Utah|Tennessee|Virginia|Minnesota|Mississippi|North Carolina|South Carolina|Kansas|Oklahoma|Maryland|New Mexico|Wisconsin|Missouri|Arkansas|Connecticut','Vermont|Delaware|Montana|North Dakota|South Dakota|Maine|New Hampshire|Rhode Island|Nebraska|West Virginia|Wyoming|Iowa|Idaho'],
['A London borough','Camden|Westminster|Barnet|Hackney','Brent|Harrow|Islington|Lambeth|Greenwich|Kensington and Chelsea|Haringey|Croydon|Wandsworth|Ealing','Enfield|Newham|Southwark|Tower Hamlets|Hounslow|Hammersmith and Fulham|Lewisham|Hillingdon|Richmond upon Thames/Richmond|Waltham Forest','Barking and Dagenham|Kingston upon Thames/Kingston|Bexley|Havering|Merton|Redbridge|Sutton|Bromley'],
['A London Underground line','Northern|Central|Piccadilly','Jubilee|Victoria|District','Circle|Bakerloo|Metropolitan','Waterloo and City|Hammersmith and City'],
['An English Premier League club, past or present','Arsenal|Chelsea|Liverpool|Manchester United/Man Utd/Man United|Manchester City/Man City|Tottenham Hotspur/Spurs/Tottenham','Brighton/Brighton and Hove Albion|Crystal Palace|Fulham|Newcastle United/Newcastle|West Ham United/West Ham|Everton|Aston Villa|Brentford|Bournemouth|Leeds United/Leeds|Leicester City/Leicester|Wolves/Wolverhampton Wanderers|Nottingham Forest/Forest','Southampton|Sunderland|West Bromwich Albion/West Brom|Ipswich Town/Ipswich|Blackburn Rovers/Blackburn|Burnley|Norwich City/Norwich|Watford|Sheffield United|Sheffield Wednesday|Stoke City/Stoke|Wigan Athletic/Wigan|Portsmouth|Birmingham City/Birmingham|Middlesbrough|Swansea City/Swansea|Bolton Wanderers/Bolton|QPR/Queens Park Rangers','Swindon Town/Swindon|Barnsley|Oldham Athletic/Oldham|Bradford City/Bradford|Blackpool|Coventry City/Coventry|Wimbledon|Charlton Athletic/Charlton|Derby County/Derby|Hull City/Hull|Reading|Huddersfield Town/Huddersfield|Cardiff City/Cardiff|Luton Town/Luton'],
['A pasta shape','Spaghetti|Penne|Fusilli','Linguine|Macaroni|Ravioli|Tagliatelle|Rigatoni|Lasagne/Lasagna|Tortellini','Farfalle|Orzo|Cannelloni|Pappardelle|Bucatini|Fettuccine|Gnocchi|Conchiglie|Vermicelli|Capellini','Orecchiette|Casarecce|Mafaldine|Strozzapreti|Cavatappi|Trofie|Paccheri|Ditalini|Radiatori|Agnolotti|Gemelli|Ziti|Cavatelli'],
['A cheese','Cheddar|Mozzarella|Brie','Parmesan/Parmigiano Reggiano|Feta|Gouda|Halloumi|Camembert|Burrata|Stilton|Blue cheese','Ricotta|Mascarpone|Red Leicester|Edam|Gruyère|Manchego|Pecorino|Gorgonzola|Emmental|Paneer|Goat cheese/Goats cheese|Swiss|Monterey Jack','Taleggio|Comté|Roquefort|Reblochon|Havarti|Wensleydale|Fontina|Jarlsberg|Provolone|Cotija|Caerphilly|Quark|Scamorza'],
['A dance style','Ballet|Hip hop|Jazz|Contemporary','Salsa|Tango|Tap|Waltz|Ballroom|Modern|Breakdance/Breaking|Street dance','Flamenco|Foxtrot|Jive|Swing|Cha cha cha/Cha cha|Rumba|Samba|Bachata|Lyrical|Irish dance|Disco|Polka|Belly dance','Merengue|Kizomba|Kathak|Bharatanatyam|Butoh|Lindy hop|Paso doble|Quickstep|Viennese waltz|Krump|Waacking|Voguing|Popping|Locking|Charleston'],
['A musical instrument','Piano|Guitar|Drums|Violin','Flute|Saxophone/Sax|Trumpet|Cello|Bass guitar/Bass|Harp|Ukulele|Clarinet|Keyboard','Oboe|Banjo|Viola|Trombone|Tuba|Recorder|Accordion|Harmonica|Xylophone|Triangle|Bassoon|French horn|Double bass|Tambourine|Bagpipes','Theremin|Marimba|Bouzouki|Mandolin|Cor anglais|Piccolo|Glockenspiel|Sitar|Balalaika|Bass clarinet|Harpsichord|Dulcimer|Timpani|Ocarina|Lute|Didgeridoo|Oboe d amore'],
['A colour','Red|Blue|Pink|Yellow|Green|Purple','Black|White|Orange|Brown|Grey/Gray|Gold|Silver|Turquoise|Violet|Navy|Beige','Teal|Magenta|Cyan|Lilac|Maroon|Crimson|Olive|Burgundy|Coral|Indigo|Peach|Mint|Lavender|Lime|Ivory|Aqua|Salmon|Scarlet|Khaki','Vermilion|Chartreuse|Cerulean|Ochre|Periwinkle|Aubergine|Auburn|Viridian|Mauve|Taupe|Fuchsia|Sienna|Ultramarine|Ecru|Carmine|Umber|Puce|Lapis lazuli|Amaranth'],
['A breed of dog','Labrador/Labrador Retriever|Golden Retriever|Poodle|Bulldog|German Shepherd','Pug|Beagle|Chihuahua|Husky/Siberian Husky|Dachshund|Border Collie|Cocker Spaniel|Dalmatian|French Bulldog|Corgi|Boxer|Labradoodle|Cavapoo|Cockapoo','Shih Tzu|Whippet|Greyhound|Great Dane|Pomeranian|Jack Russell|Doberman|Rottweiler|Maltese|Chow Chow|Newfoundland|Bichon Frise|Yorkshire Terrier|Saint Bernard|Shiba Inu|Akita|Schnauzer|Samoyed|Australian Shepherd','Basenji|Borzoi|Vizsla|Weimaraner|Papillon|Australian Labradoodle|Leonberger|Saluki|Keeshond|Afghan Hound|Basset Hound|Lhasa Apso|Bedlington Terrier|Airedale Terrier|Irish Wolfhound|Bernese Mountain Dog'],
['An airport code','LHR|JFK|LAX|MIA','EWR|LGW|CDG|DXB|ATL|SFO|STN|LTN|MCO|MAN|AMS|ORD|BOS|DFW|TLV','CLT|FLL|PBI|LCY|IAD|DCA|LGA|PHL|MAD|FCO|FRA|VIE|DUB|BCN|DEN|SEA|SYD|SIN|HND|NRT|BKK|HKG|YYZ|LAS|ZRH|LIS|DOH|JNB|IST','BWI|SLC|SNA|EYW|SWF|BUR|BNA|RSW|IND|DUS|EDI|BRS|SEN|EMA|RHO|CAG|OLB|ATH|KEF|MLE|YUL|GVA|VCE|NAP|MXP|BUD|TFS|AUH|MUC|TPA|PDX|RDU'],
['A month of the year','January|December|July','June|May|August|October','February|March|April','September|November'],
['A flower','Rose|Tulip|Daisy|Sunflower','Lily|Orchid|Daffodil|Lavender|Poppy|Dandelion|Bluebell|Peony','Carnation|Iris|Violet|Hyacinth|Marigold|Jasmine|Dahlia|Hibiscus|Lotus|Hydrangea|Chrysanthemum|Snowdrop|Pansy','Foxglove|Freesia|Anemone|Zinnia|Amaryllis|Crocus|Geranium|Begonia|Aster|Nasturtium|Delphinium|Ranunculus|Magnolia|Camellia|Gardenia|Honeysuckle'],
['A bird','Pigeon|Eagle|Parrot|Penguin|Duck','Robin|Owl|Swan|Seagull/Gull|Flamingo|Crow|Chicken|Peacock|Ostrich|Hawk|Sparrow','Magpie|Falcon|Hummingbird|Woodpecker|Puffin|Pelican|Goose|Raven|Vulture|Toucan|Kingfisher|Dove|Blackbird|Swallow|Heron|Stork|Turkey|Emu|Kiwi|Canary','Hoopoe|Kestrel|Wren|Curlew|Albatross|Cormorant|Goldfinch|Nightingale|Warbler|Starling|Swift|Sandpiper|Lapwing|Macaw|Jackdaw|Gannet|Ibis|Osprey|Kookaburra|Cassowary|Cockatoo|Avocet|Nuthatch'],
['A US state capital','Austin|Boston|Atlanta|Sacramento','Denver|Phoenix|Indianapolis|Nashville|Honolulu|Columbus|Salt Lake City|Oklahoma City|Tallahassee|Albany|Trenton|Raleigh','Montgomery|Little Rock|Hartford|Dover|Springfield|Frankfort|Baton Rouge|Annapolis|Lansing|Saint Paul/St Paul|Jackson|Lincoln|Santa Fe|Richmond|Madison|Olympia|Columbia|Providence|Harrisburg|Boise','Juneau|Des Moines|Topeka|Augusta|Jefferson City|Helena|Carson City|Concord|Bismarck|Salem|Pierre|Montpelier|Charleston|Cheyenne'],
['A planet or dwarf planet in our solar system','Earth|Mars|Jupiter','Saturn|Venus|Pluto','Mercury|Uranus|Neptune','Ceres|Eris|Haumea|Makemake'],
['A language','English|Spanish|French|German','Italian|Mandarin/Chinese|Portuguese|Arabic|Japanese|Russian|Hindi|Hebrew|Dutch|Korean|Greek','Polish|Swedish|Danish|Norwegian|Finnish|Welsh|Irish|Yiddish|Cantonese|Urdu|Bengali|Thai|Tamil|Romanian|Turkish|Swahili|Latin|Ukrainian|Czech|Hungarian|Vietnamese|Croatian|Punjabi|Persian/Farsi|Sign language/ASL/BSL','Basque|Catalan|Zulu|Xhosa|Amharic|Icelandic|Maori|Georgian|Malay|Malayalam|Tagalog|Telugu|Estonian|Maltese|Mongolian|Esperanto|Lao|Nepali|Bosnian|Burmese|Slovak|Lithuanian|Albanian|Serbian|Bulgarian|Armenian|Slovenian|Indonesian|Latvian|Pashto|Gujarati|Marathi|Kurdish|Afrikaans']
];

function makeDecks(groups,countries) {
  const ratings = [
    ['Dog|Cat|Lion|Tiger|Elephant','Armadillo|Alpaca|Antelope|Hyena|Llama|Otter|Rhino|Jellyfish|Lizard|Koala'],
    ['Apple|Banana|Orange|Strawberry','Lychee|Persimmon|Durian|Dragon fruit|Guava|Apricot|Fig|Blackcurrant'],
    ['Chocolate|Ice cream|Cookie|Brownie','Baklava|Banoffee pie|Biscotti|Profiteroles|Rice pudding|Panna cotta|Mochi|Macaron'],
    ['China|India|Japan|Thailand','Bhutan|Brunei|Laos|Timor-Leste|Turkmenistan|Kyrgyzstan|Tajikistan|Bahrain|Maldives|Oman'],
    ['South Africa|Egypt|Nigeria|Kenya|Morocco','Comoros|Djibouti|Eritrea|Lesotho|Gabon|Eswatini|Benin|Burundi|Guinea-Bissau|Togo|Mauritania|Equatorial Guinea|Seychelles|Chad'],
    ['France|Germany|Italy|Spain|United Kingdom','Liechtenstein|San Marino|Moldova|Andorra|Montenegro|Kosovo|North Macedonia|Slovenia|Vatican City|Belarus'],
    ['United States|Canada|Mexico|Brazil|Argentina','Belize|Dominica|Grenada|Suriname|Guyana|Saint Lucia|Saint Kitts and Nevis|Saint Vincent and the Grenadines|Antigua and Barbuda'],
    ['Wicked|Hamilton|The Lion King|Mamma Mia','Avenue Q|Anything Goes|Come From Away|Kinky Boots|Newsies|Waitress|Sunset Boulevard|Into the Woods|Hadestown'],
    ['Arsenal|Tottenham Hotspur|Chelsea|Liverpool|Barcelona|Real Madrid','Roma|Burnley|Ajax|Sunderland|Southampton|Brentford|Bournemouth'],
    ['Football|Basketball|Tennis|Swimming','Lacrosse|Archery|Padel|Rowing|Triathlon|Water polo|Fencing|Squash|Sailing|Judo'],
    ['Camera|Clock|Guitar','Hourglass|Treasure Chest|Anchor|Ladder|Telephone'],
    ['Pizza|Ice Cream|Sushi','Wine Glass|Coffee Cup|Noodles|Croissant'],
    ['Beach|Mountain|Rainbow','Cactus|Desert Island|Space Station|City Skyline|Campfire|Tornado'],
    ['Pizza|Spurs|Sushi|Bagels|A + L','A Furry Potato|Lemming|Crown Hat|Ninja Warrior Kit|Lake (Montanejos)|Pinemere\'s Camp|Multicolour Sprinkles|Bunny Teddy Bear|Orange Calippo|Green M&M|Science Kit']
  ];
  const split = s => s.split('|');
  const decks = extraPacks.map(([title,...bands]) => ({title,words:bands.flatMap((s,tier)=>split(s).map(entry=>{
    const [name,...aliases] = entry.split('/');
    return {name,aliases,tier};
  }))}));
  const familiar=split('Australia|New Zealand|China|Japan|India|France|Germany|Spain|Italy|United Kingdom|United States|Canada|Brazil|Mexico|South Africa|Egypt|Argentina');
  const hidden=ratings.flatMap(r=>split(r[1])).concat(split('Tuvalu|Nauru|Palau|Kiribati|Vanuatu|Micronesia|Marshall Islands|Solomon Islands'));
  const base=groups.flat();
  base.forEach(({title,words},i)=>{
    const [common,rare]=ratings[i].map(split);
    decks.push({title,words:words.map((w,j)=>({...w,tier:common.includes(w.name)?0:rare.includes(w.name)?3:
      i>=3&&i<=6 ? (familiar.includes(w.name)||split('Russia|Norway|Portugal|Greece|Sweden|Ireland|South Korea|Israel|Turkey|Jamaica|Peru|Chile|Cuba|Colombia|Vietnam|Singapore|Indonesia|Ghana|Ethiopia|Tunisia|Iceland|Netherlands|Belgium|Switzerland|Poland|Austria|Pakistan|Saudi Arabia').includes(w.name)?1:2)
      : j<words.length*.56?1:2}))});
  });
  const world=countries.map(({name,aliases})=>({name,aliases,tier:familiar.includes(name)?0:hidden.includes(name)?3:decks.slice(extraPacks.length+3,extraPacks.length+7).flatMap(d=>d.words).find(w=>w.name===name)?.tier??2}));
  decks.push({title:'A country in the world',words:world});
  return decks;
}
