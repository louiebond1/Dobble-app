'use strict';

// Most obvious answers carry the heaviest built-in weight. The lightest
// unique weight is the trench pick until real plays pull it up. Lines are
// Name|weight|alias|alias. Weights are the day-one crowd, not a rank.

const { parseBank } = require('./engine');

module.exports = parseBank([
  { id: 'fruit', text: 'A fruit', answers: `
Apple|100
Banana|96
Orange|92|oranges
Strawberry|86|strawberries
Grape|62|grapes
Lemon|56|lemons
Mango|50
Pineapple|46
Watermelon|36
Peach|30|peaches
Pear|26|pears
Cherry|22|cherries
Blueberry|20|blueberries
Kiwi|18|kiwi fruit|kiwifruit
Avocado|28
Dragon fruit|52|pitaya|pitahaya
Raspberry|16|raspberries
Plum|15|plums
Blackberry|14|blackberries
Grapefruit|12
Coconut|11
Apricot|10|apricots
Pomegranate|9
Passion fruit|8|passionfruit|passionfruit
Papaya|7
Lychee|6|litchi|lichee
Durian|5
Guava|4
Jackfruit|4
Starfruit|6|star fruit|carambola
Rambutan|6
Persimmon|6
Quince|4
Tamarind|4
Tomato|19|tomatoes
Salak|1|snake fruit
` },
  { id: 'vegetable', text: 'A vegetable', answers: `
Carrot|100|carrots
Potato|96|potatoes
Broccoli|90
Tomato|88|tomatoes
Onion|84|onions
Peas|60|pea
Corn|56|sweetcorn|sweet corn
Cucumber|50
Lettuce|46
Pepper|42|bell pepper|capsicum
Spinach|34
Cabbage|30
Cauliflower|26
Mushroom|24|mushrooms
Courgette|22|zucchini
Aubergine|20|eggplant
Green bean|18|green beans
Asparagus|16
Leek|14|leeks
Celery|12
Beetroot|10|beet|beets
Brussels sprout|9|brussels sprouts|sprout
Kale|8
Artichoke|6
Fennel|5
Okra|4
Celeriac|6
Kohlrabi|4
Romanesco|1
` },
  { id: 'cheese', text: 'A cheese', answers: `
Cheddar|100
Mozzarella|94
Brie|88
Parmesan|76|parmigiano|parmesan cheese
Stilton|58|blue cheese
Gouda|52
Feta|48
Camembert|42
Halloumi|34
Goat cheese|30|goats cheese|goat's cheese|chevre
Ricotta|26
Emmental|22|emmentaler|swiss cheese|swiss
Gruyere|18|gruyère
Manchego|14
Roquefort|12
Pecorino|10
Gorgonzola|9
Wensleydale|8
Comte|6|comté
Taleggio|4
Reblochon|6
Vacherin|4
Mimolette|1
` },
  { id: 'pizza', text: 'A pizza topping', answers: `
Pepperoni|100
Cheese|94|mozzarella
Mushroom|88|mushrooms
Ham|80
Pineapple|62
Onion|54|onions
Sausage|48
Peppers|44|pepper|bell peppers
Olives|34|olive
Chicken|30
Bacon|26
Jalapeno|22|jalapeño|jalapenos
Sweetcorn|20|corn
Tuna|18
Anchovy|16|anchovies
Spinach|12
Artichoke|10
Salami|14
Prosciutto|8
Nduja|6|'nduja
Gorgonzola|5
Capers|4
Aubergine|6|eggplant
Truffle|4
Sopressata|1
` },
  { id: 'breakfast', text: 'A breakfast food', answers: `
Cereal|100
Toast|96
Eggs|92|egg
Bacon|84
Pancakes|60|pancake
Porridge|54|oatmeal
Croissant|48
Full English|44|full english breakfast
Yoghurt|34|yogurt
Waffles|30|waffle
Sausage|26|sausages
Bagel|22
Granola|20
Omelette|18|omelet
Hash brown|16|hash browns
Kedgeree|10
Shakshuka|8
Eggs Benedict|14|eggs benedict
Congee|6
Kippers|5
Devilled kidneys|4|deviled kidneys
Menemen|6
Natto|4
Champ|1
` },
  { id: 'ice-cream', text: 'An ice cream flavour', answers: `
Vanilla|100
Chocolate|96
Strawberry|90
Mint chocolate chip|70|mint choc chip|mint
Cookie dough|58
Salted caramel|52|caramel
Cookies and cream|46|cookies & cream
Pistachio|34
Rum and raisin|28|rum raisin
Coffee|24
Rocky road|22
Honeycomb|18
Bubblegum|16
Lemon|14
Neapolitan|12
Black sesame|8
Earl Grey|6|earl grey
Brown bread|5
Olive oil|4
Hojicha|6
Mastic|4
Durian|1
` },
  { id: 'hot-drink', text: 'A hot drink', answers: `
Tea|100
Coffee|96
Hot chocolate|90|cocoa|hot cocoa
Latte|62
Cappuccino|56
Green tea|50
Chamomile|44|herbal tea|camomile
Mocha|34
Espresso|30
Chai|26|chai latte|masala chai
Matcha|22
Americano|20
Oolong|16
Horlicks|14
Rooibos|12
Builder's tea|18|builders tea|builder tea
Pu-erh|8|puerh|pu erh
Yerba mate|6|mate
Genmaicha|4
Lapsang souchong|6|lapsang
White tea|4
Butter tea|1
` },
  { id: 'sandwich', text: 'A sandwich filling', answers: `
Ham|100
Cheese|96
Chicken|90
Tuna|80
Peanut butter|60|pb
BLT|54|bacon lettuce tomato
Turkey|48
Egg mayonnaise|42|egg mayo|egg
Hummus|34
Bacon|30
Jam|26|jelly
Salami|22
Coronation chicken|18
Pastrami|14
Smoked salmon|12
Prawn mayonnaise|10|prawn mayo
Roast beef|16
Mortadella|8
Falafel|6
Potted shrimp|4
'Nduja|6|nduja
Piccalilli|4
Gentleman's relish|1|gentlemans relish
` },
  { id: 'herb', text: 'A herb or spice', answers: `
Basil|100
Mint|94
Parsley|88
Coriander|76|cilantro
Rosemary|60
Garlic|54
Oregano|48
Thyme|42
Chilli|34|chili|chilli powder|chili powder
Cinnamon|30
Ginger|26
Paprika|22
Cumin|20
Dill|16
Sage|14
Saffron|12
Cardamom|10
Turmeric|9
Nutmeg|8
Star anise|6
Sumac|4
Fenugreek|6
Grains of paradise|4
Asafoetida|1|hing
` },
  { id: 'pasta', text: 'A pasta shape', answers: `
Spaghetti|100
Penne|94
Fusilli|88
Macaroni|76|mac
Lasagne|60|lasagna
Tagliatelle|52
Ravioli|48
Linguine|42
Farfalle|34|bow tie|bowtie
Rigatoni|30
Fettuccine|26
Orzo|22
Gnocchi|20
Tortellini|16
Bucatini|12
Orecchiette|10
Pappardelle|8
Cannelloni|14
Ditalini|6
Trofie|4
Casarecce|6
Busiate|4
Strozzapreti|1
` },
  { id: 'dog', text: 'A dog breed', answers: `
Labrador|100|lab|labrador retriever
Golden retriever|96|golden|goldie
German shepherd|90|alsatian
French bulldog|78|frenchie
Poodle|60
Beagle|54
Bulldog|50|british bulldog|english bulldog
Corgi|48|welsh corgi
Rottweiler|42
Dachshund|36|sausage dog
Husky|32|siberian husky
Staffordshire|28|staffie|staffy|staffordshire bull terrier
Boxer|24
Jack Russell|22|jack russell terrier
Cocker spaniel|20
Pug|18
Border collie|16
Chihuahua|14
Great Dane|12
Shih Tzu|10|shih tzu|shihtzu
Dalmatian|9
Greyhound|8
Whippet|6
Akita|5
Basenji|4
Saluki|6
Otterhound|1
` },
  { id: 'bird', text: 'A bird', answers: `
Eagle|100
Pigeon|94
Parrot|88
Penguin|80
Owl|62
Sparrow|54
Robin|50
Duck|44
Seagull|36|gull
Crow|32
Swan|28
Chicken|24
Flamingo|22
Magpie|18
Woodpecker|16
Kingfisher|12
Puffin|10
Heron|9
Blackbird|14
Hoopoe|6
Nightjar|4
Bittern|6
Wallcreeper|4
Oilbird|1
` },
  { id: 'sea', text: 'A sea creature', answers: `
Shark|100
Dolphin|96
Whale|90
Octopus|78
Fish|70
Crab|58
Jellyfish|52
Starfish|48
Turtle|36|sea turtle
Lobster|32
Seahorse|28
Squid|24
Seal|22
Ray|18|stingray|manta ray|manta
Narwhal|14
Anglerfish|10
Nautilus|8
Otter|16
Clownfish|12
Yeti crab|4
Leafy seadragon|6|sea dragon
Vampire squid|4
Barreleye|1
` },
  { id: 'bug', text: 'A bug', answers: `
Ant|100
Spider|96
Bee|90
Fly|84
Butterfly|62
Mosquito|56
Beetle|50
Ladybird|46|ladybug
Wasp|36
Caterpillar|32
Moth|28
Grasshopper|24
Dragonfly|22
Worm|20|earthworm
Centipede|16
Praying mantis|12|mantis
Woodlouse|10|roly poly
Silverfish|8
Earwig|6
Stick insect|5|walking stick
Velvet worm|6
Assassin bug|4
Giraffe weevil|1
` },
  { id: 'farm', text: 'A farm animal', answers: `
Cow|100
Chicken|96
Pig|92
Sheep|84
Horse|62
Goat|54
Duck|48
Turkey|42
Donkey|34
Rabbit|30
Goose|26
Llama|22
Alpaca|18
Ox|16
Quail|12
Guinea fowl|10|guineafowl
Pony|14
Water buffalo|6
Yak|4
Emu|6
Zebu|4
Musk ox|1
` },
  { id: 'europe', text: 'A European country', answers: `
France|100
Spain|96
Italy|92
Germany|88
England|84
United Kingdom|72|uk|britain|great britain
Greece|62
Portugal|56
Ireland|52
Netherlands|46|holland
Scotland|70
Poland|36
Sweden|32
Norway|28
Switzerland|26
Belgium|24
Denmark|22
Austria|20
Wales|30
Croatia|16
Finland|14
Czechia|12|czech republic|czech
Hungary|11
Romania|10
Ukraine|9
Iceland|8
Turkey|15
Russia|18
Serbia|7
Bulgaria|6
Malta|6
Slovakia|5
Slovenia|5
Cyprus|5
Lithuania|4
Latvia|4
Estonia|4
Albania|4
Belarus|4
Luxembourg|6
Monaco|6
Montenegro|6
Bosnia|6|bosnia and herzegovina
North Macedonia|6|macedonia
Georgia|4
Moldova|4
Liechtenstein|4
Andorra|1
` },
  { id: 'us-state', text: 'A US state', answers: `
California|100|ca|cali
Texas|97|tx
Florida|93|fl
New York|90|ny|new york state
Hawaii|64
Alaska|58
Ohio|54
Georgia|50
Illinois|46
Pennsylvania|38
Michigan|34
North Carolina|32|nc
Arizona|30
Colorado|28
Washington|26|washington state
Nevada|24
Oregon|22
Virginia|20
Massachusetts|16
New Jersey|15
Tennessee|14
Indiana|13
Missouri|12
Maryland|11
Wisconsin|10
Minnesota|9
Alabama|7
Louisiana|7
Kentucky|7
South Carolina|7
Oklahoma|6
Connecticut|6
Iowa|6
Arkansas|6
Kansas|5
Utah|5
Mississippi|5
Nebraska|5
New Mexico|5
West Virginia|4
Idaho|4
Maine|4
New Hampshire|4
Montana|6
Rhode Island|6
South Dakota|6
Vermont|6
Wyoming|4
Delaware|4
North Dakota|1|nd
` },
  { id: 'capital', text: 'A capital city', answers: `
Paris|100
London|96
Rome|90
Washington|84|washington dc|dc
Tokyo|62
Berlin|56
Madrid|50
Cairo|42
Moscow|34
Beijing|30
Canberra|26
Ottawa|24
Wellington|22
Lisbon|18
Amsterdam|16
Vienna|14
Helsinki|12
Dublin|20
Reykjavik|8
Oslo|10
Brasília|6|brasilia
Nuuk|4
Thimphu|6
Ngerulmud|4
Yamoussoukro|1
` },
  { id: 'river', text: 'A river', answers: `
Nile|100
Amazon|96
Thames|88
Mississippi|76
Danube|58
Seine|52
Rhine|48
Ganges|36
Yangtze|30
Congo|26
Volga|22
Mekong|20
Zambezi|16
Loire|14
Hudson|12
Orinoco|10
Niger|9
Murray|8
Colorado|18
Lena|6
Ob|4
Irrawaddy|6
Salween|4
Fly|1
` },
  { id: 'island', text: 'An island', answers: `
Hawaii|100
Maldives|92
Ibiza|84
Bali|76
Iceland|60
Sicily|52
Jamaica|48
Crete|42
Madagascar|34
Cyprus|30
Santorini|26
Mallorca|22|majorca
Isle of Wight|20|wight
Borneo|16
Sardinia|14
Skye|12
Faroe Islands|10|faroe|faroes
Mauritius|8
Socotra|5
Jan Mayen|6
Bouvet|4
Clipperton|1
` },
  { id: 'job', text: 'A job', answers: `
Teacher|100
Doctor|96
Nurse|92
Police officer|80|police|policeman|policewoman
Firefighter|62|fireman|fire fighter
Chef|56
Engineer|52
Lawyer|46
Farmer|36
Driver|32
Builder|30
Dentist|28
Accountant|24
Pilot|22
Barista|20
Plumber|18
Electrician|16
Mechanic|15
Vet|14|veterinarian
Architect|12
Waiter|11|waitress|server
Artist|10
Scientist|9
Musician|8
Journalist|7
Librarian|6
Florist|5
Actuary|4
Luthier|6
Cooper|4
Fletcher|1
` },
  { id: 'subject', text: 'A school subject', answers: `
Maths|100|math|mathematics
English|96
Science|90
History|80
Geography|62
PE|56|physical education|gym
Art|50
Biology|42
Chemistry|36
Physics|32
French|28
Music|24
Spanish|22
Computing|18|computer science|ict|it
Drama|16
Latin|12
Economics|10
Religious studies|9|re|rs
Design technology|8|dt|woodwork
Philosophy|6
Psychology|5
Classics|4
Anthropology|4
Epigraphy|1
` },
  { id: 'instrument', text: 'A musical instrument', answers: `
Piano|100
Guitar|96
Drums|90|drum|drum kit
Violin|76
Flute|60
Trumpet|54
Saxophone|48|sax
Clarinet|36
Cello|32
Ukulele|28
Harp|24
Trombone|22
Banjo|18
Oboe|14
Bassoon|12
Accordion|10
Harmonica|16
Bagpipes|8|pipes
Theremin|6
Hurdy-gurdy|4|hurdy gurdy
Ondes Martenot|6|ondes martenot
Crumhorn|4
Stroh violin|1
` },
  { id: 'sport', text: 'A sport', answers: `
Football|100|soccer
Basketball|94
Tennis|88
Swimming|76
Rugby|60
Cricket|54
Golf|48
Baseball|42
Boxing|34
Volleyball|30
Hockey|26
Cycling|24
Badminton|22
Running|20|athletics
Skiing|16
Netball|14
Fencing|10
Curling|8
Rowing|12
Archery|9
American football|20
Sepak takraw|4|takraw
Hurling|6
Bossaball|4
Bicycle polo|1
` },
  { id: 'board', text: 'A board game', answers: `
Monopoly|100
Chess|96
Scrabble|90
Uno|78
Jenga|60
Cluedo|54|clue
Guess Who|48|guess who
Connect 4|42|connect four
Pictionary|34
Operation|30
Battleship|26
Sorry|22
Catan|18|settlers of catan
Ticket to Ride|14|ticket to ride
Codenames|12
Risk|16
Azul|8
Pandemic|6
Carcassonne|4
Patchwork|6
Santorini|4
The Mind|1|mind
` },
  { id: 'kitchen', text: 'Something in a kitchen', answers: `
Spoon|100
Knife|96
Fork|90
Pan|80|frying pan|saucepan
Oven|62
Fridge|56|refrigerator
Kettle|50
Toaster|44
Plate|36
Bowl|32
Mug|28|cup
Whisk|22
Chopping board|20|cutting board
Colander|16
Ladle|14
Spatula|18
Tongs|12
Peeler|10
Mandoline|6
Mortar|8|mortar and pestle|pestle
Ramekin|4
Salamander|4
Zester|6
Bain-marie|1|bain marie
` },
  { id: 'clothing', text: 'A piece of clothing', answers: `
Shirt|100|t-shirt|tshirt|tee
Trousers|94|pants
Dress|88
Jeans|80
Socks|62|sock
Jacket|56
Shoes|50|shoe
Hat|44
Skirt|34
Coat|30
Jumper|26|sweater
Shorts|22
Scarf|18
Gloves|16|glove
Hoodie|20
Waistcoat|12|vest
Tie|14
Kimono|8
Poncho|6
Dungarees|5|overalls
Cardigan|10
Gambeson|6
Farthingale|4
Himation|1
` },
  { id: 'shoe', text: 'A kind of shoe', answers: `
Trainer|100|trainers|sneaker|sneakers
Boot|94|boots
Sandal|88|sandals
High heel|76|heels|high heels|heel
Flip flop|60|flip flops|flip-flop
Slipper|54|slippers
Loafer|48|loafers
Welly|42|wellies|wellington|wellingtons
Ballet flat|34|ballet flats|pump|pumps
Clog|28|clogs
Brogue|24|brogues
Espadrille|20|espadrilles
Moccasin|16|moccasins
Chelsea boot|14|chelsea boots
Plimsoll|12|plimsolls
Derby|8
Monk strap|6
Jutti|4
Geta|6
Jika-tabi|4|jikatabi
Cowmouth shoe|1
` },
  { id: 'gem', text: 'A gemstone', answers: `
Diamond|100
Ruby|96
Emerald|90
Sapphire|80
Pearl|62
Amethyst|54
Opal|48
Topaz|36
Garnet|30
Aquamarine|26
Jade|22
Turquoise|20
Onyx|16
Amber|14
Quartz|18
Peridot|10
Tanzanite|8
Moonstone|6
Alexandrite|4
Spinel|6
Painite|4
Grandidierite|1
` },
  { id: 'tree', text: 'A tree', answers: `
Oak|100
Pine|96
Palm|90
Birch|76
Willow|60
Christmas tree|54
Maple|48
Apple|42
Cedar|34
Redwood|28
Cherry|24
Baobab|20
Cypress|16
Yew|14
Beech|18
Banyan|10
Ginkgo|8|gingko
Sequoia|12
Monkey puzzle|6
Magnolia|5
Wollemi|6
Dragon blood|4|dragon's blood
Cook pine|1
` },
  { id: 'flower', text: 'A flower', answers: `
Rose|100
Daisy|96
Tulip|90
Sunflower|80
Lily|62
Daffodil|54
Orchid|48
Lavender|42
Poppy|34
Violet|28
Peony|24
Carnation|22
Bluebell|18
Iris|16
Dandelion|20
Wisteria|12
Hyacinth|10
Bird of paradise|6
Foxglove|8
Corpse flower|4
Ghost orchid|6
Titan arum|4
Kadupul|1
` },
  { id: 'colour', text: 'A colour', answers: `
Red|100
Blue|96
Green|92
Yellow|84
Purple|62
Orange|56
Pink|52
Black|46
White|36
Brown|32
Grey|28|gray
Gold|24
Teal|18
Maroon|16
Navy|14
Beige|12
Turquoise|20
Silver|15
Chartreuse|8
Periwinkle|6
Vermilion|4
Celadon|6
Fulvous|4
Glaucous|1
` },
  { id: 'transport', text: 'A way to travel', answers: `
Car|100
Bus|96
Train|90
Bike|82|bicycle
Plane|70|aeroplane|airplane
Boat|58
Taxi|52|cab
Tram|42
Motorbike|36|motorcycle
Ferry|30
Scooter|26
Helicopter|22
Underground|20|subway|metro|tube
Lorry|18|truck
Walking|16|on foot
Rickshaw|10
Gondola|8
Hot air balloon|12|balloon
Funicular|5
Hydrofoil|4
Sedan chair|4
Maglev|6
Coracle|1
` },
  { id: 'tool', text: 'A tool', answers: `
Hammer|100
Screwdriver|96
Saw|90
Drill|80
Spanner|62|wrench
Pliers|54
Tape measure|48|measuring tape
Axe|36
Chisel|30
Ladder|26
Spirit level|22|level
Mallet|18
Clamp|16
Sander|14
Plane|12
Stanley knife|10|box cutter|utility knife
Bradawl|6
Drawknife|4|draw knife
Adze|6
Gimlet|4
Froe|1
` },
  { id: 'hobby', text: 'A hobby', answers: `
Reading|100
Cooking|94
Gaming|88|video games|games
Football|76|soccer
Drawing|60
Running|54
Music|48
Photography|42
Gardening|34
Swimming|30
Hiking|26
Painting|22
Knitting|18
Chess|16
Baking|20
Pottery|12
Birdwatching|10|bird watching
Sewing|8
Calligraphy|6
Origami|5
Marbling|6
Whittling|4
Philately|1|stamp collecting
` },
  { id: 'dessert', text: 'A dessert', answers: `
Cake|100
Ice cream|96|icecream
Chocolate|90
Brownie|76|brownies
Cheesecake|62
Apple pie|54|pie
Cookie|48|biscuit
Tiramisu|36
Pudding|32
Doughnut|28|donut
Trifle|24
Pavlova|20
Creme brulee|16|crème brûlée|creme brulee
Baklava|14
Sticky toffee pudding|12|sticky toffee
Banoffee pie|10|banoffee
Mochi|8
Gulab jamun|6
Panna cotta|5
Cannoli|4
Sfogliatella|4
Knafeh|6
Mishti doi|1
` },
  { id: 'biscuit', text: 'A biscuit', answers: `
Digestive|100
Chocolate digestive|90|choc digestive
Hobnob|84
Custard cream|76
Bourbon|62
Rich tea|56
Shortbread|50
Jammie Dodger|44|jammie dodgers
Ginger nut|36|gingernut
Oreo|32
Party ring|26|party rings
Nice|22
Pink wafer|18|pink wafers
Garibaldi|14
Fig roll|12|fig rolls
Malted milk|10
Wagon Wheel|8
Empire biscuit|6
Bath Oliver|4
Abernethy|6
Lemon puff|4
Arrowroot|1
` },
  { id: 'crisp', text: 'A crisp flavour', answers: `
Ready salted|100|salted|plain
Cheese and onion|96
Salt and vinegar|90
Prawn cocktail|76
Smoky bacon|62|bacon
Roast chicken|52
Pickled onion|46
Beef|36
Sour cream|32|sour cream and onion
Sweet chilli|28|sweet chili
Worcestershire|22|worcester|worcester sauce
Tomato ketchup|18|ketchup
Sea salt|16
Steak|14|flame grilled steak
Marmite|10
Chip shop curry|8|curry
Cheese|12
Truffle|5
Roast beef|6
Hedgehog|4
Haggis|1
` },
  { id: 'myth', text: 'A mythical creature', answers: `
Dragon|100
Unicorn|96
Mermaid|90
Phoenix|80
Vampire|62
Werewolf|56
Fairy|50|faerie
Griffin|42|gryphon|griffon
Cyclops|34
Minotaur|30
Kraken|26
Pegasus|22
Sphinx|18
Basilisk|14
Chimera|12
Banshee|10
Yeti|8
Kelpie|6
Amarok|4
Bonnacon|6
Encantado|4
Wolpertinger|1
` },
  { id: 'language', text: 'A language', answers: `
English|100
Spanish|96
French|92
German|86
Chinese|72|mandarin
Italian|58
Japanese|52
Arabic|46
Portuguese|36
Russian|32
Hindi|28
Korean|24
Latin|20
Greek|18
Welsh|14
Irish|12|irish gaelic|gaelic
Punjabi|10
Swahili|8
Basque|6
Xhosa|4
Inuktitut|6
Ainu|4
Piraha|1|pirahã
` },
  { id: 'dance', text: 'A dance', answers: `
Waltz|100
Salsa|96
Ballet|90
Tango|80
Hip hop|62|hip-hop
Breakdance|54|breaking|breakdancing
Foxtrot|44
Samba|36
Flamenco|32
Jive|26
Tap|22|tap dance
Rumba|18
Cha-cha|16|cha cha|chacha
Morris dance|12|morris
Capoeira|10
Kathak|8
Bharatanatyam|6
Butoh|4
Gambuh|4
Legong|1
` },
  { id: 'room', text: 'A room in a house', answers: `
Kitchen|100
Bedroom|96
Bathroom|90
Living room|84|lounge
Dining room|62
Hallway|54|hall
Attic|48
Basement|42|cellar
Garage|36
Study|30|office
Loft|24
Pantry|20
Utility room|18|utility|laundry
Conservatory|16
Nursery|14
Landing|12
Library|10
Snug|6
Boot room|4
Scullery|4
Priest hole|1
` },
  { id: 'fizzy', text: 'A fizzy drink', answers: `
Coke|100|coca cola|coca-cola|coca cola
Pepsi|96
Lemonade|90
Fanta|80
Sprite|64
Dr Pepper|56
Ginger beer|48
Tango|36
Lilt|30
Irn-Bru|26|irn bru|irnbru
Root beer|22
Cream soda|18
Dandelion and burdock|14
Appletiser|12
San Pellegrino|10|pellegrino
Chinotto|6
Ramune|5
Moxie|4
Sarsaparilla|6
Shrub|4
Switchel|1
` },
  { id: 'bread', text: 'A bread', answers: `
White bread|100|white
Brown bread|94|wholemeal|whole wheat|brown
Sourdough|84
Baguette|74
Bagel|62
Pitta|54|pita
Ciabatta|48
Rye|40
Focaccia|34
Naan|30
Brioche|26
Roti|22
Soda bread|18
Challah|14
Pumpernickel|12
Injera|8
Barmbrack|6
Damper|4
Tsoureki|6
Mantou|4
Bammy|1
` },
  { id: 'weather', text: 'A kind of weather', answers: `
Rain|100|rainy
Sun|96|sunny
Snow|90|snowy
Wind|82|windy
Cloud|64|cloudy|clouds
Storm|56|stormy
Fog|48|foggy
Hail|36
Thunder|30|lightning
Rainbow|26
Drizzle|22
Frost|18
Mist|16
Blizzard|14
Humidity|12|humid
Sleet|10
Graupel|6
Haboob|4
Derecho|6
Virga|4
Katabatic wind|1|katabatic
` },
  { id: 'zoo', text: 'A zoo animal', answers: `
Lion|100
Elephant|96
Tiger|92
Giraffe|86
Monkey|64
Penguin|58
Zebra|52
Bear|48
Hippo|38|hippopotamus
Crocodile|34
Kangaroo|30
Panda|28
Alligator|26
Rhino|22|rhinoceros
Gorilla|20
Flamingo|16
Meerkat|14
Quokka|10
Tapir|8
Okapi|6
Axolotl|5
Fossa|4
Binturong|4
Gerenuk|1
` },
]);
