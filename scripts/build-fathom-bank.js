'use strict';

// Builds lib/krillion/bank.json from curated heads plus Wikidata.
// Run: node scripts/build-fathom-bank.js
// The game reads the JSON only. It does not call Wikidata at play time.

const fs = require('fs');
const path = require('path');
const { normalize } = require('../lib/krillion/engine');

const OUT = path.join(__dirname, '../lib/krillion/bank.json');

const CATALOG = [
  { id: 'dessert', text: 'A dessert', q: 'Q182940', prop: 'P279', head: ['Cake', 'Ice cream', 'Chocolate', 'Cookie', 'Brownie', 'Cheesecake', 'Pie', 'Doughnut', 'Pudding', 'Cupcake', 'Tiramisu', 'Brownie', 'Ice cream sundae', 'Apple pie', 'Chocolate cake', 'Flan', 'Crème brûlée', 'Custard', 'Mousse', 'Gelato', 'Sorbet', 'Fudge', 'Macaron', 'Eclair', 'Cannoli', 'Churro', 'Baklava', 'Pavlova', 'Trifle', 'Banoffee pie', 'Sticky toffee pudding', 'Rice pudding', 'Tres leches cake', 'Creme caramel', 'Panna cotta', 'Profiterole', 'Tarte Tatin', 'Affogato', 'Knafeh', 'Laddu'], aliases: { 'creme brulee': ['creme brulee'], flan: ['leche flan', 'flan cake'] } },
  { id: 'fruit', text: 'A fruit', q: 'Q1364', prop: 'P279', head: ['Apple', 'Banana', 'Orange', 'Strawberry', 'Grape', 'Lemon', 'Mango', 'Pineapple', 'Watermelon', 'Peach', 'Pear', 'Cherry', 'Blueberry', 'Kiwi', 'Avocado', 'Raspberry', 'Plum', 'Blackberry', 'Grapefruit', 'Coconut', 'Apricot', 'Pomegranate', 'Papaya', 'Passion fruit', 'Lychee', 'Guava', 'Fig', 'Date', 'Cranberry', 'Melon', 'Tomato', 'Dragon fruit', 'Salak'] },
  { id: 'vegetable', text: 'A vegetable', q: 'Q11004', prop: 'P279', head: ['Carrot', 'Potato', 'Broccoli', 'Tomato', 'Onion', 'Peas', 'Corn', 'Cucumber', 'Lettuce', 'Pepper', 'Spinach', 'Cabbage', 'Cauliflower', 'Mushroom', 'Courgette', 'Aubergine', 'Green bean', 'Asparagus', 'Leek', 'Celery', 'Beetroot', 'Kale', 'Sweetcorn', 'Pumpkin', 'Radish', 'Turnip', 'Parsnip', 'Artichoke', 'Fennel', 'Okra', 'Kohlrabi', 'Romanesco'] },
  { id: 'cheese', text: 'A cheese', q: 'Q10943', prop: 'P279', head: ['Cheddar', 'Mozzarella', 'Brie', 'Parmesan', 'Gouda', 'Feta', 'Camembert', 'Swiss', 'Blue cheese', 'Goat cheese', 'Halloumi', 'Ricotta', 'Gruyere', 'Manchego', 'Stilton', 'Emmental', 'Roquefort', 'Gorgonzola', 'Provolone', 'Monterey Jack', 'Cream cheese', 'Cottage cheese', 'Pecorino', 'Comte', 'Taleggio', 'Wensleydale', 'Mimolette'] },
  { id: 'tree', text: 'A tree', q: 'Q10884', prop: 'P279', head: ['Oak', 'Pine', 'Palm', 'Birch', 'Willow', 'Maple', 'Cedar', 'Fir', 'Cherry', 'Apple', 'Redwood', 'Spruce', 'Beech', 'Ash', 'Elm', 'Cypress', 'Yew', 'Baobab', 'Sequoia', 'Magnolia', 'Olive', 'Walnut', 'Chestnut', 'Hazel', 'Poplar', 'Sycamore', 'Eucalyptus', 'Banyan', 'Ginkgo', 'Monkey puzzle', 'Wollemi'], aliases: { cherry: ['blossom', 'cherry blossom', 'cherry tree'], fir: ['xmas tree', 'christmas tree', 'xmas', 'fir tree'], palm: ['palm tree'], spruce: ['spruce tree'], oak: ['oak tree'], pine: ['pine tree'], willow: ['willow tree'], maple: ['maple tree'], birch: ['birch tree'], apple: ['apple tree'] } },
  { id: 'flower', text: 'A flower', q: 'Q506', prop: 'P279', head: ['Rose', 'Daisy', 'Tulip', 'Sunflower', 'Lily', 'Daffodil', 'Orchid', 'Lavender', 'Poppy', 'Violet', 'Peony', 'Carnation', 'Bluebell', 'Iris', 'Dandelion', 'Wisteria', 'Hyacinth', 'Marigold', 'Chrysanthemum', 'Jasmine', 'Hibiscus', 'Lotus', 'Magnolia', 'Camellia', 'Foxglove', 'Buttercup', 'Primrose', 'Snowdrop', 'Geranium', 'Petunia', 'Pansy', 'Bird of paradise', 'Corpse flower', 'Ghost orchid', 'Kadupul'] },
  { id: 'bird', text: 'A bird', q: 'Q5113', prop: 'P279', head: ['Eagle', 'Pigeon', 'Parrot', 'Penguin', 'Owl', 'Sparrow', 'Robin', 'Duck', 'Seagull', 'Crow', 'Swan', 'Chicken', 'Flamingo', 'Magpie', 'Woodpecker', 'Blackbird', 'Heron', 'Kingfisher', 'Puffin', 'Peacock', 'Hummingbird', 'Falcon', 'Hawk', 'Ostrich', 'Emu', 'Toucan', 'Pelican', 'Albatross', 'Nightjar', 'Hoopoe', 'Oilbird'] },
  { id: 'fish', text: 'A fish', q: 'Q152', prop: 'P279', head: ['Salmon', 'Tuna', 'Cod', 'Goldfish', 'Trout', 'Bass', 'Carp', 'Sardine', 'Mackerel', 'Herring', 'Haddock', 'Plaice', 'Halibut', 'Anchovy', 'Swordfish', 'Marlin', 'Catfish', 'Pike', 'Perch', 'Koi', 'Clownfish', 'Anglerfish', 'Barracuda', 'Eel', 'Sturgeon', 'Piranha', 'Guppy', 'Betta', 'Lionfish', 'Coelacanth'] },
  { id: 'mammal', text: 'A mammal', q: 'Q7377', prop: 'P279', head: ['Dog', 'Cat', 'Human', 'Horse', 'Cow', 'Lion', 'Tiger', 'Elephant', 'Bear', 'Wolf', 'Fox', 'Deer', 'Rabbit', 'Mouse', 'Rat', 'Pig', 'Sheep', 'Goat', 'Monkey', 'Gorilla', 'Whale', 'Dolphin', 'Bat', 'Kangaroo', 'Panda', 'Giraffe', 'Zebra', 'Hippo', 'Rhino', 'Otter', 'Seal', 'Walrus', 'Platypus', 'Aardvark', 'Okapi', 'Pangolin'] },
  { id: 'insect', text: 'An insect', q: 'Q1390', prop: 'P279', head: ['Ant', 'Bee', 'Fly', 'Butterfly', 'Mosquito', 'Beetle', 'Ladybird', 'Wasp', 'Moth', 'Grasshopper', 'Dragonfly', 'Cricket', 'Cockroach', 'Termite', 'Flea', 'Louse', 'Firefly', 'Weevil', 'Cicada', 'Aphid', 'Stick insect', 'Praying mantis', 'Earwig', 'Silverfish', 'Giraffe weevil'] },
  { id: 'dog', text: 'A dog breed', q: 'Q39367', prop: 'P31', head: ['Labrador', 'Golden retriever', 'German shepherd', 'French bulldog', 'Poodle', 'Beagle', 'Bulldog', 'Corgi', 'Rottweiler', 'Dachshund', 'Husky', 'Boxer', 'Pug', 'Chihuahua', 'Great Dane', 'Border collie', 'Shih Tzu', 'Dalmatian', 'Greyhound', 'Whippet', 'Akita', 'Basenji', 'Saluki', 'Otterhound'], aliases: { labrador: ['lab', 'labrador retriever'], 'german shepherd': ['alsatian'], 'french bulldog': ['frenchie'], corgi: ['welsh corgi'], dachshund: ['sausage dog'], husky: ['siberian husky'] } },
  { id: 'cat-breed', text: 'A cat breed', q: 'Q43577', prop: 'P31', head: ['Siamese', 'Persian', 'Maine Coon', 'Ragdoll', 'Bengal', 'Sphynx', 'British Shorthair', 'Abyssinian', 'Birman', 'Scottish Fold', 'Russian Blue', 'Savannah', 'Norwegian Forest', 'Oriental', 'Burmese', 'Tonkinese', 'Devon Rex', 'Cornish Rex', 'Manx', 'Turkish Van', 'Chartreux', 'Singapura', 'Sokoke', 'Peterbald'] },
  { id: 'dinosaur', text: 'A dinosaur', q: 'Q430', prop: 'P279', head: ['Tyrannosaurus', 'Triceratops', 'Velociraptor', 'Stegosaurus', 'Brachiosaurus', 'Diplodocus', 'Allosaurus', 'Spinosaurus', 'Ankylosaurus', 'Parasaurolophus', 'Apatosaurus', 'Iguanodon', 'Carnotaurus', 'Dilophosaurus', 'Pteranodon', 'Brontosaurus', 'Compsognathus', 'Gallimimus', 'Pachycephalosaurus', 'Therizinosaurus', 'Microraptor', 'Archaeopteryx', 'Mamenchisaurus', 'Amargasaurus'] },
  { id: 'snake', text: 'A snake', q: 'Q25376', prop: 'P279', head: ['Cobra', 'Python', 'Viper', 'Rattlesnake', 'Boa', 'Anaconda', 'Mamba', 'Adder', 'Coral snake', 'Kingsnake', 'Garter snake', 'Copperhead', 'Taipan', 'Sea snake', 'Grass snake', 'Milk snake', 'Hognose', 'Boomslang', 'Krait', 'Asp', 'Fer-de-lance', 'Bushmaster', 'Sidewinder', 'Indigo snake'] },
  { id: 'horse', text: 'A horse breed', q: 'Q3868', prop: 'P31', head: ['Thoroughbred', 'Arabian', 'Quarter Horse', 'Clydesdale', 'Shetland', 'Appaloosa', 'Mustang', 'Friesian', 'Shire', 'Paint', 'Morgan', 'Andalusian', 'Lipizzaner', 'Haflinger', 'Welsh pony', 'Icelandic', 'Percheron', 'Belgian', 'Hackney', 'Akhal-Teke', 'Marwari', 'Falabella', 'Exmoor', 'Caspian'] },
  { id: 'country', text: 'A country', q: 'Q6256', prop: 'P31', head: ['France', 'United States', 'United Kingdom', 'Spain', 'Italy', 'Germany', 'China', 'Japan', 'India', 'Brazil', 'Canada', 'Australia', 'Mexico', 'England', 'Ireland', 'Scotland', 'Portugal', 'Greece', 'Netherlands', 'Sweden', 'Norway', 'Poland', 'Switzerland', 'Belgium', 'Austria', 'Denmark', 'Finland', 'Russia', 'Egypt', 'South Africa', 'Argentina', 'New Zealand', 'South Korea', 'Turkey', 'Thailand', 'Andorra'], aliases: { 'united states': ['usa', 'us', 'america', 'u s a', 'united states of america'], 'united kingdom': ['uk', 'britain', 'great britain'], england: ['england'] } },
  { id: 'capital', text: 'A capital city', q: 'Q5110', prop: 'P31', head: ['Paris', 'London', 'Washington', 'Rome', 'Tokyo', 'Berlin', 'Madrid', 'Moscow', 'Beijing', 'Cairo', 'Canberra', 'Ottawa', 'Wellington', 'Lisbon', 'Amsterdam', 'Vienna', 'Dublin', 'Oslo', 'Helsinki', 'Reykjavik', 'Brasília', 'Nuuk', 'Thimphu', 'Yamoussoukro', 'Ngerulmud'], aliases: { washington: ['washington dc', 'dc'] } },
  { id: 'city', text: 'A city', q: 'Q515', prop: 'P31', head: ['London', 'Paris', 'New York', 'Tokyo', 'Los Angeles', 'Chicago', 'Berlin', 'Rome', 'Madrid', 'Sydney', 'Toronto', 'Mumbai', 'Beijing', 'Shanghai', 'Dubai', 'Singapore', 'Hong Kong', 'Barcelona', 'Amsterdam', 'Vienna', 'Prague', 'Bangkok', 'Seoul', 'Mexico City', 'Cairo', 'Istanbul', 'Rio de Janeiro', 'Buenos Aires', 'Cape Town', 'Auckland'] },
  { id: 'river', text: 'A river', q: 'Q4022', prop: 'P31', head: ['Nile', 'Amazon', 'Thames', 'Mississippi', 'Danube', 'Seine', 'Rhine', 'Ganges', 'Yangtze', 'Congo', 'Volga', 'Mekong', 'Zambezi', 'Loire', 'Hudson', 'Colorado', 'Niger', 'Murray', 'Orinoco', 'Lena', 'Ob', 'Irrawaddy', 'Salween', 'Fly'] },
  { id: 'mountain', text: 'A mountain', q: 'Q8502', prop: 'P31', head: ['Everest', 'K2', 'Kilimanjaro', 'Mont Blanc', 'Matterhorn', 'Denali', 'Fuji', 'Blanc', 'Aconcagua', 'Elbrus', 'Rainier', 'Whitney', 'Ben Nevis', 'Snowdon', 'Olympus', 'Sinai', 'Etna', 'Vesuvius', 'Kenya', 'Cook', 'Logan', 'Annapurna', 'Makalu', 'Lhotse', 'Kangchenjunga'] },
  { id: 'island', text: 'An island', q: 'Q23442', prop: 'P31', head: ['Hawaii', 'Madagascar', 'Iceland', 'Ireland', 'Sicily', 'Bali', 'Ibiza', 'Jamaica', 'Crete', 'Cyprus', 'Malta', 'Borneo', 'Honshu', 'Taiwan', 'Sri Lanka', 'Greenland', 'Cuba', 'Mallorca', 'Santorini', 'Skye', 'Isle of Wight', 'Sardinia', 'Corsica', 'Mauritius', 'Socotra', 'Clipperton'] },
  { id: 'lake', text: 'A lake', q: 'Q23397', prop: 'P31', head: ['Superior', 'Victoria', 'Baikal', 'Michigan', 'Tanganyika', 'Great Bear', 'Malawi', 'Great Slave', 'Erie', 'Winnipeg', 'Ontario', 'Ladoga', 'Balkhash', 'Onega', 'Titicaca', 'Nicaragua', 'Eyre', 'Turkana', 'Issyk-Kul', 'Van', 'Urmia', 'Geneva', 'Como', 'Garda', 'Windermere', 'Loch Ness'] },
  { id: 'volcano', text: 'A volcano', q: 'Q8072', prop: 'P31', head: ['Vesuvius', 'Etna', 'Fuji', 'Krakatoa', 'St Helens', 'Kilimanjaro', 'Mauna Loa', 'Kilauea', 'Popocatepetl', 'Cotopaxi', 'Eyjafjallajokull', 'Stromboli', 'Santorini', 'Tambora', 'Pinatubo', 'Rainier', 'Hood', 'Erebus', 'Erta Ale', 'Nyiragongo', 'Yasur', 'White Island', 'Mayon', 'Taal'] },
  { id: 'language', text: 'A language', q: 'Q34770', prop: 'P31', head: ['English', 'Spanish', 'French', 'German', 'Chinese', 'Mandarin', 'Italian', 'Japanese', 'Arabic', 'Portuguese', 'Russian', 'Hindi', 'Korean', 'Latin', 'Greek', 'Welsh', 'Irish', 'Punjabi', 'Swahili', 'Basque', 'Xhosa', 'Inuktitut', 'Ainu', 'Piraha'], aliases: { chinese: ['mandarin'], irish: ['irish gaelic', 'gaelic'] } },
  { id: 'instrument', text: 'A musical instrument', q: 'Q34379', prop: 'P279', head: ['Piano', 'Guitar', 'Drums', 'Violin', 'Flute', 'Trumpet', 'Saxophone', 'Clarinet', 'Cello', 'Ukulele', 'Harp', 'Trombone', 'Banjo', 'Oboe', 'Bassoon', 'Accordion', 'Harmonica', 'Bagpipes', 'Theremin', 'Hurdy-gurdy', 'Ondes Martenot', 'Crumhorn', 'Stroh violin'], aliases: { drums: ['drum', 'drum kit'], saxophone: ['sax'] } },
  { id: 'sport', text: 'A sport', q: 'Q349', prop: 'P279', head: ['Football', 'Basketball', 'Tennis', 'Swimming', 'Rugby', 'Cricket', 'Golf', 'Baseball', 'Boxing', 'Volleyball', 'Hockey', 'Cycling', 'Badminton', 'Running', 'Skiing', 'Netball', 'Rowing', 'Archery', 'Fencing', 'Curling', 'Hurling', 'Sepak takraw', 'Bossaball', 'Bicycle polo'], aliases: { football: ['soccer'] } },
  { id: 'board', text: 'A board game', q: 'Q131436', prop: 'P279', head: ['Monopoly', 'Chess', 'Scrabble', 'Uno', 'Jenga', 'Cluedo', 'Guess Who', 'Connect 4', 'Pictionary', 'Operation', 'Battleship', 'Sorry', 'Risk', 'Catan', 'Ticket to Ride', 'Codenames', 'Azul', 'Pandemic', 'Carcassonne', 'Patchwork', 'Santorini', 'The Mind'], aliases: { cluedo: ['clue'], 'connect 4': ['connect four'], catan: ['settlers of catan'] } },
  { id: 'job', text: 'A job', q: 'Q28640', prop: 'P31', head: ['Teacher', 'Doctor', 'Nurse', 'Police officer', 'Firefighter', 'Chef', 'Engineer', 'Lawyer', 'Farmer', 'Driver', 'Builder', 'Dentist', 'Accountant', 'Pilot', 'Barista', 'Plumber', 'Electrician', 'Mechanic', 'Vet', 'Architect', 'Waiter', 'Artist', 'Scientist', 'Musician', 'Journalist', 'Librarian', 'Florist', 'Actuary', 'Luthier', 'Cooper', 'Fletcher'], aliases: { 'police officer': ['police', 'policeman'], firefighter: ['fireman'], vet: ['veterinarian'] } },
  { id: 'element', text: 'A chemical element', q: 'Q11344', prop: 'P31', head: ['Oxygen', 'Hydrogen', 'Carbon', 'Gold', 'Iron', 'Silver', 'Helium', 'Nitrogen', 'Sodium', 'Calcium', 'Copper', 'Zinc', 'Lead', 'Mercury', 'Uranium', 'Neon', 'Chlorine', 'Potassium', 'Magnesium', 'Aluminium', 'Silicon', 'Sulfur', 'Phosphorus', 'Iodine', 'Tin', 'Nickel', 'Cobalt', 'Platinum', 'Titanium', 'Lithium', 'Fluorine', 'Argon', 'Krypton', 'Xenon', 'Radon', 'Oganesson'] },
  { id: 'gem', text: 'A gemstone', q: 'Q83437', prop: 'P279', head: ['Diamond', 'Ruby', 'Emerald', 'Sapphire', 'Pearl', 'Amethyst', 'Opal', 'Topaz', 'Garnet', 'Aquamarine', 'Jade', 'Turquoise', 'Onyx', 'Amber', 'Quartz', 'Peridot', 'Tanzanite', 'Moonstone', 'Alexandrite', 'Spinel', 'Painite', 'Grandidierite'] },
  { id: 'currency', text: 'A currency', q: 'Q8142', prop: 'P31', head: ['Dollar', 'Euro', 'Pound', 'Yen', 'Yuan', 'Rupee', 'Peso', 'Franc', 'Won', 'Real', 'Rand', 'Krone', 'Lira', 'Dinar', 'Dirham', 'Ruble', 'Baht', 'Ringgit', 'Shekel', 'Forint', 'Zloty', 'Koruna', 'Kuna', 'Leu', 'Bitcoin'] },
  { id: 'pasta', text: 'A pasta shape', q: 'Q178285', prop: 'P279', head: ['Spaghetti', 'Penne', 'Fusilli', 'Macaroni', 'Lasagne', 'Tagliatelle', 'Ravioli', 'Linguine', 'Farfalle', 'Rigatoni', 'Fettuccine', 'Orzo', 'Gnocchi', 'Tortellini', 'Cannelloni', 'Bucatini', 'Orecchiette', 'Pappardelle', 'Ditalini', 'Trofie', 'Casarecce', 'Strozzapreti'], aliases: { farfalle: ['bow tie', 'bowtie'], macaroni: ['mac'], lasagne: ['lasagna'] } },
  { id: 'bread', text: 'A bread', q: 'Q7802', prop: 'P279', head: ['White bread', 'Brown bread', 'Sourdough', 'Baguette', 'Bagel', 'Pitta', 'Ciabatta', 'Rye', 'Focaccia', 'Naan', 'Brioche', 'Roti', 'Soda bread', 'Challah', 'Pumpernickel', 'Injera', 'Barmbrack', 'Damper', 'Tsoureki', 'Mantou', 'Bammy', 'Focaccia', 'Pretzel', 'Croissant', 'Tortilla', 'Chapati', 'Pita'] },
  { id: 'cake', text: 'A cake', q: 'Q13276', prop: 'P279', head: ['Chocolate cake', 'Sponge cake', 'Cheesecake', 'Carrot cake', 'Red velvet', 'Fruit cake', 'Coffee cake', 'Pound cake', 'Angel food cake', 'Black Forest', 'Victoria sponge', 'Lemon drizzle', 'Birthday cake', 'Cupcake', 'Swiss roll', 'Madeira cake', 'Battenberg', 'Opera cake', 'Sachertorte', 'Baumkuchen', 'King cake', 'Pound cake'] },
  { id: 'candy', text: 'A sweet', q: 'Q185583', prop: 'P279', head: ['Chocolate', 'Fudge', 'Toffee', 'Lollipop', 'Gummy bear', 'Marshmallow', 'Caramel', 'Liquorice', 'Jelly bean', 'Peppermint', 'Nougat', 'Praline', 'Truffle', 'Bonbon', 'Turkish delight', 'Halva', 'Marzipan', 'Brittle', 'Taffy', 'Rock candy', 'Cotton candy', 'Sherbet', 'Pastille', 'Lokum'] },
  { id: 'soup', text: 'A soup', q: 'Q41415', prop: 'P279', head: ['Tomato soup', 'Chicken soup', 'Minestrone', 'Chowder', 'Ramen', 'Pho', 'Bisque', 'Gazpacho', 'Borscht', 'French onion', 'Lentil soup', 'Pea soup', 'Miso', 'Hot and sour', 'Wonton', 'Gumbo', 'Bouillabaisse', 'Vichyssoise', 'Consomme', 'Mulligatawny', 'Cullen skink', 'Cock-a-leekie', 'Avgolemono', 'Tom yum'] },
  { id: 'sauce', text: 'A sauce', q: 'Q178558', prop: 'P279', head: ['Ketchup', 'Mayonnaise', 'Gravy', 'Soy sauce', 'Pesto', 'Alfredo', 'Bolognese', 'Marinara', 'Hollandaise', 'Bechamel', 'BBQ sauce', 'Hot sauce', 'Salsa', 'Hummus', 'Tahini', 'Aioli', 'Tartare', 'Worcestershire', 'Fish sauce', 'Oyster sauce', 'Chimichurri', 'Romesco', 'Mole', 'Sriracha'] },
  { id: 'spice', text: 'A herb or spice', q: 'Q42527', prop: 'P279', head: ['Basil', 'Mint', 'Parsley', 'Coriander', 'Rosemary', 'Garlic', 'Oregano', 'Thyme', 'Chilli', 'Cinnamon', 'Ginger', 'Paprika', 'Cumin', 'Dill', 'Sage', 'Saffron', 'Cardamom', 'Turmeric', 'Nutmeg', 'Star anise', 'Sumac', 'Fenugreek', 'Asafoetida'], aliases: { coriander: ['cilantro'], chilli: ['chili', 'chilli powder'] } },
  { id: 'nut', text: 'A nut', q: 'Q11009', prop: 'P279', head: ['Peanut', 'Almond', 'Walnut', 'Cashew', 'Pistachio', 'Hazelnut', 'Pecan', 'Macadamia', 'Brazil nut', 'Chestnut', 'Pine nut', 'Coconut', 'Acorn', 'Hickory', 'Kola nut', 'Candlenut', 'Beech nut', 'Butternut', 'Ginkgo nut', 'Water chestnut', 'Tiger nut', 'Baru nut'] },
  { id: 'mushroom', text: 'A mushroom', q: 'Q327354', prop: 'P279', head: ['Button mushroom', 'Portobello', 'Shiitake', 'Oyster', 'Chanterelle', 'Porcini', 'Morel', 'Enoki', 'Maitake', 'Truffle', 'Chestnut mushroom', 'Cremini', 'Lion mane', 'Reishi', 'Chaga', 'Puffball', 'Shaggy mane', 'Death cap', 'Fly agaric', 'Bolete', 'Ink cap', 'Wood ear', 'Matsutake', 'Cordyceps'] },
  { id: 'cocktail', text: 'A cocktail', q: 'Q134768', prop: 'P279', head: ['Martini', 'Margarita', 'Mojito', 'Old Fashioned', 'Negroni', 'Daiquiri', 'Cosmopolitan', 'Manhattan', 'Pina colada', 'Bloody Mary', 'Whiskey sour', 'Mai Tai', 'Gin and tonic', 'Aperol spritz', 'Espresso martini', 'Moscow mule', 'Caipirinha', 'Sidecar', 'French 75', 'Paloma', 'Bellini', 'Mimosa', 'Sazerac', 'Aviation'] },
  { id: 'beer', text: 'A beer style', q: 'Q131419', prop: 'P279', head: ['Lager', 'Ale', 'Stout', 'IPA', 'Pilsner', 'Porter', 'Wheat beer', 'Pale ale', 'Bitter', 'Sour', 'Saison', 'Bock', 'Dubbel', 'Tripel', 'Lambic', 'Gose', 'Kolsch', 'Marzen', 'Dunkel', 'Hefeweizen', 'Barleywine', 'Mild', 'Scotch ale', 'Rauchbier'] },
  { id: 'soft-drink', text: 'A fizzy drink', q: 'Q147538', prop: 'P279', head: ['Coke', 'Pepsi', 'Lemonade', 'Fanta', 'Sprite', 'Dr Pepper', 'Ginger beer', 'Tango', 'Lilt', 'Irn-Bru', 'Root beer', 'Cream soda', 'Dandelion and burdock', 'Appletiser', 'San Pellegrino', 'Chinotto', 'Ramune', 'Moxie', 'Sarsaparilla', 'Shrub', 'Switchel'], aliases: { coke: ['coca cola', 'coca-cola'] } },
  { id: 'aircraft', text: 'An aircraft', q: 'Q11436', prop: 'P279', head: ['Aeroplane', 'Helicopter', 'Glider', 'Hot air balloon', 'Airship', 'Jet', 'Biplane', 'Seaplane', 'Fighter', 'Bomber', 'Drone', 'Hang glider', 'Paraglider', 'Autogyro', 'Concorde', 'Boeing 747', 'Spitfire', 'Cessna', 'Airbus', 'Zeppelin', 'Blimp', 'Ultralight'] },
  { id: 'ship', text: 'A type of ship', q: 'Q11446', prop: 'P31', head: ['Sailboat', 'Yacht', 'Ferry', 'Cargo ship', 'Cruise ship', 'Tanker', 'Submarine', 'Destroyer', 'Aircraft carrier', 'Battleship', 'Canoe', 'Kayak', 'Dinghy', 'Trawler', 'Galleon', 'Longship', 'Gondola', 'Catamaran', 'Trimaran', 'Barge', 'Tugboat', 'Icebreaker', 'Frigate', 'Corvette'] },
  { id: 'tool', text: 'A tool', q: 'Q39546', prop: 'P279', head: ['Hammer', 'Screwdriver', 'Saw', 'Drill', 'Spanner', 'Pliers', 'Tape measure', 'Axe', 'Chisel', 'Ladder', 'Spirit level', 'Mallet', 'Clamp', 'Sander', 'Plane', 'Stanley knife', 'Bradawl', 'Drawknife', 'Adze', 'Gimlet', 'Froe'], aliases: { spanner: ['wrench'], 'tape measure': ['measuring tape'], 'spirit level': ['level'], 'stanley knife': ['box cutter', 'utility knife'] } },
  { id: 'clothing', text: 'A piece of clothing', q: 'Q11460', prop: 'P279', head: ['Shirt', 'Trousers', 'Dress', 'Jeans', 'Socks', 'Jacket', 'Shoes', 'Hat', 'Skirt', 'Coat', 'Jumper', 'Shorts', 'Scarf', 'Gloves', 'Hoodie', 'Tie', 'Waistcoat', 'Kimono', 'Poncho', 'Cardigan', 'Dungarees', 'Gambeson', 'Himation'], aliases: { shirt: ['t-shirt', 'tshirt', 'tee'], trousers: ['pants'], jumper: ['sweater'], waistcoat: ['vest'] } },
  { id: 'shoe', text: 'A kind of shoe', q: 'Q22676', prop: 'P279', head: ['Trainer', 'Boot', 'Sandal', 'High heel', 'Flip flop', 'Slipper', 'Loafer', 'Welly', 'Ballet flat', 'Clog', 'Brogue', 'Espadrille', 'Moccasin', 'Chelsea boot', 'Plimsoll', 'Derby', 'Monk strap', 'Jutti', 'Geta', 'Jika-tabi'], aliases: { trainer: ['trainers', 'sneaker', 'sneakers'], boot: ['boots'], welly: ['wellies', 'wellington'] } },
  { id: 'hat', text: 'A hat', q: 'Q80151', prop: 'P279', head: ['Cap', 'Beanie', 'Fedora', 'Top hat', 'Beret', 'Sombrero', 'Cowboy hat', 'Bowler', 'Trilby', 'Sun hat', 'Baseball cap', 'Bucket hat', 'Fez', 'Turban', 'Hijab', 'Bonnet', 'Cloche', 'Panama', 'Boater', 'Deerstalker', 'Ushanka', 'Keffiyeh', 'Tam o shanter', 'Pith helmet'] },
  { id: 'dance', text: 'A dance', q: 'Q11639', prop: 'P279', head: ['Waltz', 'Salsa', 'Ballet', 'Tango', 'Hip hop', 'Breakdance', 'Foxtrot', 'Samba', 'Flamenco', 'Jive', 'Tap', 'Rumba', 'Cha-cha', 'Morris dance', 'Capoeira', 'Kathak', 'Bharatanatyam', 'Butoh', 'Gambuh', 'Legong'], aliases: { 'hip hop': ['hip-hop'], breakdance: ['breaking'], tap: ['tap dance'], 'cha-cha': ['cha cha', 'chacha'], 'morris dance': ['morris'] } },
  { id: 'constellation', text: 'A constellation', q: 'Q8928', prop: 'P31', head: ['Orion', 'Ursa Major', 'Ursa Minor', 'Cassiopeia', 'Andromeda', 'Pegasus', 'Draco', 'Cygnus', 'Lyra', 'Aquila', 'Scorpius', 'Sagittarius', 'Leo', 'Virgo', 'Gemini', 'Taurus', 'Aries', 'Cancer', 'Libra', 'Aquarius', 'Pisces', 'Capricornus', 'Centaurus', 'Crux', 'Canis Major', 'Perseus', 'Hercules', 'Bootes'] },
  { id: 'shark', text: 'A shark', q: 'Q25306', prop: 'P279', head: ['Great white', 'Hammerhead', 'Tiger shark', 'Whale shark', 'Bull shark', 'Mako', 'Nurse shark', 'Reef shark', 'Thresher', 'Blue shark', 'Lemon shark', 'Goblin shark', 'Basking shark', 'Megamouth', 'Cookiecutter', 'Wobbegong', 'Angel shark', 'Dogfish', 'Sawshark', 'Greenland shark', 'Porbeagle', 'Silky shark', 'Blacktip', 'Whitetip'] },
  { id: 'whale', text: 'A whale', q: 'Q42196', prop: 'P279', head: ['Blue whale', 'Humpback', 'Orca', 'Sperm whale', 'Fin whale', 'Beluga', 'Narwhal', 'Minke', 'Gray whale', 'Right whale', 'Bowhead', 'Sei whale', 'Pilot whale', 'Beaked whale', 'Bryde whale', 'Pygmy sperm whale', 'Dwarf sperm whale', 'False killer whale', 'Melon-headed whale'] },
  { id: 'butterfly', text: 'A butterfly', q: 'Q9700', prop: 'P279', head: ['Monarch', 'Swallowtail', 'Peacock', 'Red admiral', 'Painted lady', 'Cabbage white', 'Blue morpho', 'Skipper', 'Fritillary', 'Hairstreak', 'Comma', 'Brimstone', 'Orange tip', 'Small tortoiseshell', 'Gatekeeper', 'Speckled wood', 'Ringlet', 'Meadow brown', 'Apollo', 'Birdwing', 'Glasswing', 'Ulysses'] },
  { id: 'beetle', text: 'A beetle', q: 'Q22671', prop: 'P279', head: ['Ladybird', 'Stag beetle', 'Dung beetle', 'Weevil', 'Firefly', 'Scarab', 'Longhorn', 'Ground beetle', 'Rove beetle', 'Click beetle', 'Jewel beetle', 'Leaf beetle', 'Tiger beetle', 'Water beetle', 'Carrion beetle', 'Blister beetle', 'Hercules beetle', 'Goliath beetle', 'Giraffe weevil', 'Violin beetle'] },
  { id: 'spider', text: 'A spider', q: 'Q1357', prop: 'P279', head: ['Tarantula', 'Black widow', 'House spider', 'Wolf spider', 'Jumping spider', 'Orb weaver', 'Garden spider', 'Huntsman', 'Trapdoor', 'Funnel web', 'Crab spider', 'Cellar spider', 'Daddy long legs', 'Recluse', 'Brazilian wandering', 'Goliath birdeater', 'Peacock spider', 'Spitting spider', 'Net casting', 'Water spider'] },
  { id: 'reptile', text: 'A reptile', q: 'Q10811', prop: 'P279', head: ['Snake', 'Lizard', 'Crocodile', 'Alligator', 'Turtle', 'Tortoise', 'Gecko', 'Iguana', 'Chameleon', 'Komodo dragon', 'Monitor', 'Skink', 'Tuatara', 'Caiman', 'Gharial', 'Anole', 'Bearded dragon', 'Python', 'Cobra', 'Viper', 'Sea turtle', 'Box turtle', 'Frilled lizard', 'Thorny devil'] },
  { id: 'amphibian', text: 'An amphibian', q: 'Q10908', prop: 'P279', head: ['Frog', 'Toad', 'Salamander', 'Newt', 'Axolotl', 'Caecilian', 'Tree frog', 'Bullfrog', 'Poison dart frog', 'Glass frog', 'Fire salamander', 'Olm', 'Hellbender', 'Mudpuppy', 'Siren', 'Spadefoot', 'Midwife toad', 'Natterjack', 'Pool frog', 'Tomato frog', 'Pacman frog', 'Spring peeper'] },
  { id: 'bone', text: 'A bone', q: 'Q46533', prop: 'P31', head: ['Skull', 'Femur', 'Rib', 'Spine', 'Pelvis', 'Tibia', 'Fibula', 'Humerus', 'Radius', 'Ulna', 'Clavicle', 'Scapula', 'Sternum', 'Patella', 'Mandible', 'Coccyx', 'Sacrum', 'Hyoid', 'Calcaneus', 'Talus', 'Phalanx', 'Metacarpal', 'Metatarsal', 'Ilium', 'Ischium'] },
  { id: 'organ', text: 'A body organ', q: 'Q712378', prop: 'P31', head: ['Heart', 'Brain', 'Lung', 'Liver', 'Kidney', 'Stomach', 'Skin', 'Eye', 'Ear', 'Intestine', 'Pancreas', 'Spleen', 'Bladder', 'Gallbladder', 'Thyroid', 'Appendix', 'Ovary', 'Testis', 'Uterus', 'Prostate', 'Thymus', 'Adrenal', 'Pituitary', 'Tongue', 'Larynx'] },
  { id: 'emotion', text: 'An emotion', q: 'Q9415', prop: 'P31', head: ['Happiness', 'Sadness', 'Anger', 'Fear', 'Love', 'Joy', 'Disgust', 'Surprise', 'Anxiety', 'Jealousy', 'Pride', 'Shame', 'Guilt', 'Hope', 'Grief', 'Excitement', 'Boredom', 'Loneliness', 'Gratitude', 'Envy', 'Contempt', 'Awe', 'Relief', 'Nostalgia', 'Embarrassment'] },
  { id: 'cloud', text: 'A cloud', q: 'Q8074', prop: 'P279', head: ['Cumulus', 'Cirrus', 'Stratus', 'Cumulonimbus', 'Nimbostratus', 'Altostratus', 'Altocumulus', 'Cirrostratus', 'Cirrocumulus', 'Stratocumulus', 'Lenticular', 'Mammatus', 'Contrail', 'Fog', 'Pileus', 'Virga', 'Arcus', 'Shelf cloud', 'Wall cloud', 'Funnel cloud', 'Noctilucent', 'Kelvin Helmholtz'] },
  { id: 'mineral', text: 'A mineral', q: 'Q7946', prop: 'P279', head: ['Quartz', 'Diamond', 'Gold', 'Salt', 'Feldspar', 'Mica', 'Calcite', 'Gypsum', 'Talc', 'Fluorite', 'Pyrite', 'Hematite', 'Magnetite', 'Malachite', 'Azurite', 'Topaz', 'Garnet', 'Olivine', 'Beryl', 'Tourmaline', 'Opal', 'Jade', 'Amber', 'Graphite', 'Sulfur', 'Halite'] },
  { id: 'metal', text: 'A metal', q: 'Q11426', prop: 'P279', head: ['Iron', 'Gold', 'Silver', 'Copper', 'Aluminium', 'Steel', 'Tin', 'Lead', 'Zinc', 'Nickel', 'Platinum', 'Titanium', 'Bronze', 'Brass', 'Mercury', 'Lithium', 'Magnesium', 'Chromium', 'Cobalt', 'Tungsten', 'Uranium', 'Sodium', 'Potassium', 'Calcium', 'Palladium'] },
  { id: 'fabric', text: 'A fabric', q: 'Q28823', prop: 'P279', head: ['Cotton', 'Wool', 'Silk', 'Linen', 'Denim', 'Polyester', 'Nylon', 'Velvet', 'Satin', 'Leather', 'Lace', 'Tweed', 'Corduroy', 'Fleece', 'Canvas', 'Chiffon', 'Tulle', 'Felt', 'Jersey', 'Flannel', 'Twill', 'Organza', 'Brocade', 'Cashmere', 'Hemp', 'Rayon'] },
  { id: 'music-genre', text: 'A music genre', q: 'Q188451', prop: 'P31', head: ['Rock', 'Pop', 'Jazz', 'Classical', 'Hip hop', 'Country', 'Blues', 'Reggae', 'Metal', 'Folk', 'Electronic', 'Soul', 'Funk', 'Disco', 'Punk', 'Indie', 'R&B', 'Opera', 'Techno', 'House', 'Ambient', 'Gospel', 'Ska', 'Grunge', 'Bossa nova', 'Klezmer'] },
  { id: 'art-movement', text: 'An art movement', q: 'Q968159', prop: 'P31', head: ['Impressionism', 'Cubism', 'Surrealism', 'Baroque', 'Renaissance', 'Romanticism', 'Pop art', 'Abstract expressionism', 'Art nouveau', 'Art deco', 'Dada', 'Futurism', 'Minimalism', 'Realism', 'Gothic', 'Rococo', 'Neoclassicism', 'Expressionism', 'Fauvism', 'Bauhaus', 'Pointillism', 'Mannerism'] },
  { id: 'card-game', text: 'A card game', q: 'Q142714', prop: 'P279', head: ['Poker', 'Blackjack', 'Bridge', 'Solitaire', 'Rummy', 'Snap', 'Go Fish', 'Hearts', 'Spades', 'Crazy eights', 'Uno', 'Canasta', 'Whist', 'Euchre', 'Pinochle', 'Baccarat', 'Cribbage', 'War', 'Old Maid', 'President', 'Shithead', 'Exploding Kittens', 'Magic', 'Yu-Gi-Oh'] },
  { id: 'literary-genre', text: 'A kind of book', q: 'Q223393', prop: 'P279', head: ['Novel', 'Poetry', 'Biography', 'Mystery', 'Science fiction', 'Fantasy', 'Romance', 'Thriller', 'Horror', 'History', 'Memoir', 'Essay', 'Comic', 'Cookbook', 'Travel', 'Crime', 'Western', 'Satire', 'Tragedy', 'Comedy', 'Fable', 'Myth', 'Diary', 'Textbook', 'Graphic novel'] },
  { id: 'us-state', text: 'A US state', head: ['California', 'Texas', 'Florida', 'New York', 'Hawaii', 'Alaska', 'Ohio', 'Georgia', 'Illinois', 'Pennsylvania', 'Michigan', 'North Carolina', 'Arizona', 'Colorado', 'Washington', 'Nevada', 'Oregon', 'Virginia', 'Massachusetts', 'New Jersey', 'Tennessee', 'Indiana', 'Missouri', 'Maryland', 'Wisconsin', 'Minnesota', 'Alabama', 'Louisiana', 'Kentucky', 'South Carolina', 'Oklahoma', 'Connecticut', 'Iowa', 'Arkansas', 'Kansas', 'Utah', 'Mississippi', 'Nebraska', 'New Mexico', 'West Virginia', 'Idaho', 'Maine', 'New Hampshire', 'Montana', 'Rhode Island', 'South Dakota', 'Vermont', 'Wyoming', 'Delaware', 'North Dakota'] },
  { id: 'europe', text: 'A European country', head: ['France', 'Spain', 'Italy', 'Germany', 'England', 'United Kingdom', 'Greece', 'Portugal', 'Ireland', 'Netherlands', 'Scotland', 'Poland', 'Sweden', 'Norway', 'Switzerland', 'Belgium', 'Denmark', 'Austria', 'Wales', 'Croatia', 'Finland', 'Czechia', 'Hungary', 'Romania', 'Ukraine', 'Iceland', 'Turkey', 'Russia', 'Serbia', 'Bulgaria', 'Malta', 'Slovakia', 'Slovenia', 'Cyprus', 'Lithuania', 'Latvia', 'Estonia', 'Albania', 'Belarus', 'Luxembourg', 'Monaco', 'Montenegro', 'Bosnia', 'North Macedonia', 'Moldova', 'Georgia', 'Liechtenstein', 'Andorra'], aliases: { 'united kingdom': ['uk', 'britain'], netherlands: ['holland'], czechia: ['czech republic'] } },
  { id: 'colour', text: 'A colour', head: ['Red', 'Blue', 'Green', 'Yellow', 'Purple', 'Orange', 'Pink', 'Black', 'White', 'Brown', 'Grey', 'Gold', 'Silver', 'Teal', 'Maroon', 'Navy', 'Beige', 'Turquoise', 'Cyan', 'Magenta', 'Violet', 'Indigo', 'Crimson', 'Scarlet', 'Burgundy', 'Olive', 'Lime', 'Mint', 'Coral', 'Peach', 'Lavender', 'Lilac', 'Mauve', 'Tan', 'Khaki', 'Cream', 'Ivory', 'Charcoal', 'Azure', 'Cobalt', 'Sapphire', 'Emerald', 'Ruby', 'Amber', 'Bronze', 'Copper', 'Rust', 'Ochre', 'Sepia', 'Taupe', 'Ecru', 'Periwinkle', 'Chartreuse', 'Vermilion', 'Celadon', 'Glaucous', 'Fulvous', 'Puce', 'Fuchsia', 'Cerulean', 'Ultramarine', 'Viridian', 'Carmine', 'Alizarin', 'Gamboge', 'Sinopia', 'Smalt', 'Woad', 'Tyrian purple'] },
  { id: 'ice-cream', text: 'An ice cream flavour', head: ['Vanilla', 'Chocolate', 'Strawberry', 'Mint chocolate chip', 'Cookie dough', 'Salted caramel', 'Cookies and cream', 'Pistachio', 'Rum and raisin', 'Coffee', 'Rocky road', 'Honeycomb', 'Bubblegum', 'Lemon', 'Neapolitan', 'Butter pecan', 'Cherry', 'Banana', 'Coconut', 'Mango', 'Raspberry', 'Blueberry', 'Peach', 'Maple', 'Ginger', 'Cinnamon', 'Almond', 'Hazelnut', 'Peanut butter', 'Brownie', 'Cheesecake', 'Tiramisu', 'Matcha', 'Black sesame', 'Earl Grey', 'Lavender', 'Honey', 'Toffee', 'Fudge', 'Praline', 'Sorbet', 'Gelato', 'Tutti frutti', 'Rum raisin', 'Ube', 'Taro', 'Durian', 'Olive oil', 'Hojicha', 'Mastic'] },
  { id: 'breakfast', text: 'A breakfast food', head: ['Cereal', 'Toast', 'Eggs', 'Bacon', 'Pancakes', 'Porridge', 'Croissant', 'Full English', 'Yoghurt', 'Waffles', 'Sausage', 'Bagel', 'Granola', 'Omelette', 'Hash brown', 'Muffin', 'Fruit', 'Juice', 'Coffee', 'Tea', 'Beans', 'Mushrooms', 'Tomato', 'Black pudding', 'Kedgeree', 'Shakshuka', 'Eggs Benedict', 'Congee', 'Kippers', 'Smoked salmon', 'Avocado toast', 'Smoothie', 'Parfait', 'French toast', 'Crepes', 'Bircher muesli', 'Grits', 'Biscuits and gravy', 'Chilaquiles', 'Menemen', 'Natto', 'Congee', 'Dim sum', 'Idli', 'Dosa', 'Miso soup', 'Rice porridge', 'Champ'] },
  { id: 'pizza', text: 'A pizza topping', head: ['Pepperoni', 'Cheese', 'Mushroom', 'Ham', 'Pineapple', 'Onion', 'Sausage', 'Peppers', 'Olives', 'Chicken', 'Bacon', 'Jalapeno', 'Sweetcorn', 'Tuna', 'Anchovy', 'Spinach', 'Salami', 'Tomato', 'Basil', 'Garlic', 'Artichoke', 'Prosciutto', 'Nduja', 'Gorgonzola', 'Capers', 'Aubergine', 'Rocket', 'Egg', 'Prawn', 'Chorizo', 'Meatball', 'Feta', 'Ricotta', 'Pesto', 'Truffle', 'Fig', 'Goat cheese', 'Red onion', 'Sun dried tomato', 'Courgette', 'Broccoli', 'Potato', 'Sopressata'] },
  { id: 'subject', text: 'A school subject', head: ['Maths', 'English', 'Science', 'History', 'Geography', 'PE', 'Art', 'Biology', 'Chemistry', 'Physics', 'French', 'Music', 'Spanish', 'Computing', 'Drama', 'Latin', 'Economics', 'Religious studies', 'Design technology', 'Philosophy', 'Psychology', 'German', 'Italian', 'Mandarin', 'Algebra', 'Geometry', 'Statistics', 'Literature', 'Creative writing', 'Sociology', 'Politics', 'Law', 'Business', 'Accounting', 'Engineering', 'Computer science', 'Astronomy', 'Geology', 'Ecology', 'Anatomy', 'Classics', 'Anthropology', 'Archaeology', 'Linguistics', 'Ethics', 'Logic', 'Epigraphy'] },
  { id: 'hobby', text: 'A hobby', head: ['Reading', 'Cooking', 'Gaming', 'Football', 'Drawing', 'Running', 'Music', 'Photography', 'Gardening', 'Swimming', 'Hiking', 'Painting', 'Knitting', 'Chess', 'Baking', 'Pottery', 'Birdwatching', 'Sewing', 'Calligraphy', 'Origami', 'Fishing', 'Cycling', 'Yoga', 'Dancing', 'Writing', 'Singing', 'Collecting', 'Woodwork', 'Model making', 'Astronomy', 'Camping', 'Climbing', 'Surfing', 'Skiing', 'Skating', 'Martial arts', 'Meditation', 'Journaling', 'Scrapbooking', 'Embroidery', 'Whittling', 'Marbling', 'Philately'] },
  { id: 'weather', text: 'A kind of weather', head: ['Rain', 'Sun', 'Snow', 'Wind', 'Cloud', 'Storm', 'Fog', 'Hail', 'Thunder', 'Rainbow', 'Drizzle', 'Frost', 'Mist', 'Blizzard', 'Humidity', 'Sleet', 'Lightning', 'Tornado', 'Hurricane', 'Monsoon', 'Drought', 'Heatwave', 'Gale', 'Squall', 'Downpour', 'Flurry', 'Ice', 'Dew', 'Hoarfrost', 'Graupel', 'Haboob', 'Derecho', 'Virga', 'Katabatic wind', 'Chinook', 'Sirocco', 'Mistral', 'Bora', 'Harmattan', 'Zephyr'] },
  { id: 'room', text: 'A room in a house', head: ['Kitchen', 'Bedroom', 'Bathroom', 'Living room', 'Dining room', 'Hallway', 'Attic', 'Basement', 'Garage', 'Study', 'Loft', 'Pantry', 'Utility room', 'Conservatory', 'Nursery', 'Landing', 'Library', 'Snug', 'Boot room', 'Scullery', 'Cellar', 'Porch', 'Sunroom', 'Den', 'Playroom', 'Laundry', 'Closet', 'Wardrobe', 'Office', 'Guest room', 'Master bedroom', 'Ensuite', 'Powder room', 'Mudroom', 'Foyer', 'Atrium', 'Orangery', 'Priest hole', 'Buttery', 'Larder', 'Still room', 'Solar'] },
  { id: 'kitchen', text: 'Something in a kitchen', head: ['Spoon', 'Knife', 'Fork', 'Pan', 'Oven', 'Fridge', 'Kettle', 'Toaster', 'Plate', 'Bowl', 'Mug', 'Whisk', 'Chopping board', 'Colander', 'Ladle', 'Spatula', 'Tongs', 'Peeler', 'Grater', 'Sieve', 'Scales', 'Blender', 'Microwave', 'Dishwasher', 'Sink', 'Tap', 'Tea towel', 'Apron', 'Rolling pin', 'Measuring jug', 'Corkscrew', 'Can opener', 'Timer', 'Mortar', 'Mandoline', 'Ramekin', 'Zester', 'Salamander', 'Bain-marie', 'Spider', 'Skimmer', 'Chinois'] },
  { id: 'sandwich', text: 'A sandwich filling', head: ['Ham', 'Cheese', 'Chicken', 'Tuna', 'Peanut butter', 'BLT', 'Turkey', 'Egg mayonnaise', 'Hummus', 'Bacon', 'Jam', 'Salami', 'Coronation chicken', 'Pastrami', 'Smoked salmon', 'Prawn mayonnaise', 'Roast beef', 'Mortadella', 'Falafel', 'Potted shrimp', 'Nduja', 'Piccalilli', 'Gentleman relish', 'Cucumber', 'Tomato', 'Lettuce', 'Mayo', 'Mustard', 'Pickle', 'Chutney', 'Brie', 'Camembert', 'Avocado', 'Egg', 'Sausage', 'Meatball', 'Pulled pork', 'Tofu', 'Halloumi', 'Mozzarella'] },
  { id: 'hot-drink', text: 'A hot drink', head: ['Tea', 'Coffee', 'Hot chocolate', 'Latte', 'Cappuccino', 'Green tea', 'Chamomile', 'Mocha', 'Espresso', 'Chai', 'Matcha', 'Americano', 'Oolong', 'Horlicks', 'Rooibos', 'Builders tea', 'Pu-erh', 'Yerba mate', 'Genmaicha', 'Lapsang souchong', 'White tea', 'Butter tea', 'Earl Grey', 'Peppermint tea', 'Ginger tea', 'Lemon tea', 'Flat white', 'Macchiato', 'Cortado', 'Affogato', 'Mulled wine', 'Hot toddy', 'Sake', 'Bovril', 'Milo', 'Ovaltine'] },
  { id: 'farm', text: 'A farm animal', head: ['Cow', 'Chicken', 'Pig', 'Sheep', 'Horse', 'Goat', 'Duck', 'Turkey', 'Donkey', 'Rabbit', 'Goose', 'Llama', 'Alpaca', 'Ox', 'Quail', 'Guinea fowl', 'Pony', 'Mule', 'Water buffalo', 'Yak', 'Emu', 'Ostrich', 'Zebu', 'Musk ox', 'Highland cow', 'Jersey cow', 'Friesian', 'Tamworth', 'Gloucester Old Spot', 'Suffolk sheep', 'Merino', 'Angora goat', 'Khaki Campbell', 'Pekin duck', 'Silkie', 'Orpington', 'Rhode Island Red', 'Leghorn', 'Bantam', 'Peacock', 'Ferret', 'Bee'] },
  { id: 'crisp', text: 'A crisp flavour', head: ['Ready salted', 'Cheese and onion', 'Salt and vinegar', 'Prawn cocktail', 'Smoky bacon', 'Roast chicken', 'Pickled onion', 'Beef', 'Sour cream', 'Sweet chilli', 'Worcestershire', 'Tomato ketchup', 'Sea salt', 'Steak', 'Marmite', 'Chip shop curry', 'Cheese', 'Truffle', 'Roast beef', 'Hedgehog', 'Haggis', 'Scampi', 'Lamb and mint', 'Thai sweet chilli', 'Flame grilled steak', 'Ham and mustard', 'Chorizo', 'Wasabi', 'Seaweed', 'Vinegar', 'Paprika', 'Barbecue', 'Honey roast ham', 'Chicken and thyme', 'Pastrami', 'Brie', 'Stilton', 'Truffle and sea salt', 'Cider vinegar', 'Malt vinegar'] },
  { id: 'biscuit', text: 'A biscuit', head: ['Digestive', 'Chocolate digestive', 'Hobnob', 'Custard cream', 'Bourbon', 'Rich tea', 'Shortbread', 'Jammie Dodger', 'Ginger nut', 'Oreo', 'Party ring', 'Nice', 'Pink wafer', 'Garibaldi', 'Fig roll', 'Malted milk', 'Wagon Wheel', 'Empire biscuit', 'Bath Oliver', 'Abernethy', 'Lemon puff', 'Arrowroot', 'Ginger snap', 'Shortcake', 'Macaron', 'Biscotti', 'Amaretti', 'Speculoos', 'Stroopwafel', 'Anzac', 'Tim Tam', 'Marie', 'Morning coffee', 'Malted milk', 'Chocolate finger', 'KitKat', 'Penguin', 'Blue Riband', 'Club', 'Tunnock tea cake'] },
  { id: 'body', text: 'A body part', head: ['Head', 'Arm', 'Leg', 'Hand', 'Foot', 'Eye', 'Ear', 'Nose', 'Mouth', 'Heart', 'Brain', 'Knee', 'Elbow', 'Shoulder', 'Finger', 'Toe', 'Neck', 'Back', 'Chest', 'Stomach', 'Hip', 'Ankle', 'Wrist', 'Thumb', 'Tongue', 'Tooth', 'Lip', 'Chin', 'Cheek', 'Forehead', 'Eyebrow', 'Eyelash', 'Nail', 'Heel', 'Shin', 'Thigh', 'Calf', 'Spine', 'Rib', 'Skull', 'Liver', 'Lung', 'Kidney', 'Skin', 'Hair'] },
  { id: 'planet', text: 'A planet or moon', head: ['Earth', 'Mars', 'Jupiter', 'Saturn', 'Venus', 'Mercury', 'Neptune', 'Uranus', 'Pluto', 'Moon', 'Europa', 'Titan', 'Ganymede', 'Callisto', 'Io', 'Triton', 'Enceladus', 'Miranda', 'Oberon', 'Titania', 'Charon', 'Phobos', 'Deimos', 'Rhea', 'Dione', 'Iapetus', 'Mimas', 'Tethys', 'Ariel', 'Umbriel', 'Ceres', 'Eris', 'Haumea', 'Makemake', 'Nereid', 'Proteus', 'Puck', 'Himalia', 'Amalthea', 'Hyperion', 'Janus', 'Epimetheus', 'Phoebe', 'Helene', 'Nix', 'Hydra', 'Kerberos', 'Styx'] },
  { id: 'shape', text: 'A shape', head: ['Circle', 'Square', 'Triangle', 'Rectangle', 'Oval', 'Star', 'Heart', 'Diamond', 'Pentagon', 'Hexagon', 'Octagon', 'Sphere', 'Cube', 'Cone', 'Cylinder', 'Pyramid', 'Prism', 'Trapezoid', 'Parallelogram', 'Rhombus', 'Ellipse', 'Crescent', 'Cross', 'Arrow', 'Spiral', 'Helix', 'Torus', 'Dodecahedron', 'Icosahedron', 'Tetrahedron', 'Octahedron', 'Semicircle', 'Quadrilateral', 'Polygon', 'Kite', 'Annulus', 'Sector', 'Segment', 'Frustum', 'Hyperboloid'] },
  { id: 'instrument-family', text: 'A musical instrument family', head: ['Strings', 'Brass', 'Woodwind', 'Percussion', 'Keyboard', 'Electronic', 'Voice', 'Piano', 'Guitar', 'Violin', 'Drums', 'Flute', 'Trumpet', 'Saxophone', 'Clarinet', 'Oboe', 'Bassoon', 'Harp', 'Cello', 'Double bass', 'Viola', 'Trombone', 'Tuba', 'French horn', 'Euphonium', 'Cornet', 'Piccolo', 'Recorder', 'Banjo', 'Mandolin', 'Ukulele', 'Accordion', 'Organ', 'Harpsichord', 'Synthesizer', 'Theremin', 'Xylophone', 'Marimba', 'Timpani', 'Cymbals', 'Tambourine', 'Bongos', 'Congas', 'Djembe', 'Sitar', 'Erhu', 'Koto', 'Didgeridoo', 'Bagpipes'] },
  { id: 'film', text: 'A film', q: 'Q11424', prop: 'P31', head: ['The Godfather', 'Star Wars', 'Jaws', 'Titanic', 'Casablanca', 'Psycho', 'Alien', 'The Wizard of Oz', 'Citizen Kane', 'Pulp Fiction'] },
  { id: 'video-game', text: 'A video game', q: 'Q7889', prop: 'P31', head: ['Tetris', 'Minecraft', 'Pac-Man', 'Super Mario Bros', 'The Legend of Zelda', 'Pokemon', 'Fortnite', 'Chess', 'Solitaire'] },
  { id: 'university', text: 'A university', q: 'Q3918', prop: 'P31', head: ['Oxford', 'Cambridge', 'Harvard', 'Yale', 'Stanford', 'MIT', 'Princeton', 'Columbia', 'Berkeley', 'Sorbonne'] },
  { id: 'programming-language', text: 'A programming language', q: 'Q9143', prop: 'P31', head: ['Python', 'JavaScript', 'Java', 'C', 'C++', 'Ruby', 'Go', 'Rust', 'Swift', 'PHP', 'SQL', 'TypeScript', 'Kotlin', 'Scratch'] },
  { id: 'operating-system', text: 'An operating system', q: 'Q9135', prop: 'P31', head: ['Windows', 'macOS', 'Linux', 'Android', 'iOS', 'Unix', 'DOS', 'Ubuntu', 'Chrome OS', 'MS-DOS'] },
  { id: 'painter', text: 'A painter', q: 'Q1028181', prop: 'P31', head: ['Picasso', 'Van Gogh', 'Da Vinci', 'Monet', 'Rembrandt', 'Michelangelo', 'Warhol', 'Dalí', 'Kahlo', 'Pollock'] },
  { id: 'composer', text: 'A composer', q: 'Q36834', prop: 'P31', head: ['Mozart', 'Beethoven', 'Bach', 'Chopin', 'Vivaldi', 'Tchaikovsky', 'Brahms', 'Handel', 'Wagner', 'Debussy'] },
  { id: 'philosopher', text: 'A philosopher', q: 'Q4964182', prop: 'P31', head: ['Plato', 'Aristotle', 'Socrates', 'Kant', 'Nietzsche', 'Descartes', 'Confucius', 'Locke', 'Hume', 'Wittgenstein'] },
  { id: 'mathematician', text: 'A mathematician', q: 'Q170790', prop: 'P31', head: ['Euclid', 'Newton', 'Euler', 'Gauss', 'Pythagoras', 'Archimedes', 'Riemann', 'Noether', 'Turing', 'Ramanujan'] },
  { id: 'writer', text: 'A writer', q: 'Q36180', prop: 'P31', head: ['Shakespeare', 'Dickens', 'Austen', 'Tolkien', 'Orwell', 'Hemingway', 'Christie', 'Poe', 'Homer', 'Joyce'] },
  { id: 'bridge', text: 'A bridge', q: 'Q12280', prop: 'P31', head: ['Golden Gate', 'Tower Bridge', 'Brooklyn Bridge', 'London Bridge', 'Rialto', 'Sydney Harbour Bridge', 'Millau', 'Forth Bridge'] },
  { id: 'castle', text: 'A castle', q: 'Q23413', prop: 'P31', head: ['Windsor', 'Neuschwanstein', 'Edinburgh Castle', 'Tower of London', 'Himeji', 'Alhambra', 'Versailles', 'Hogwarts'] },
  { id: 'skyscraper', text: 'A skyscraper', q: 'Q11303', prop: 'P31', head: ['Empire State Building', 'Burj Khalifa', 'Chrysler Building', 'Shard', 'Willis Tower', 'Petronas Towers', 'Taipei 101'] },
  { id: 'museum', text: 'A museum', q: 'Q33506', prop: 'P31', head: ['Louvre', 'British Museum', 'Met', 'Smithsonian', 'Prado', 'Uffizi', 'Hermitage', 'MoMA', 'Tate', 'Vatican Museums'] },
  { id: 'airport', text: 'An airport', q: 'Q1248784', prop: 'P31', head: ['Heathrow', 'JFK', 'LAX', 'Charles de Gaulle', 'Dubai', 'Schiphol', 'Changi', 'Haneda', 'Frankfurt', 'O Hare'] },
  { id: 'stadium', text: 'A stadium', q: 'Q483110', prop: 'P31', head: ['Wembley', 'Camp Nou', 'Old Trafford', 'Maracana', 'Yankee Stadium', 'Fenway Park', 'Melbourne Cricket Ground', 'Stade de France'] },
  { id: 'national-park', text: 'A national park', q: 'Q46169', prop: 'P31', head: ['Yellowstone', 'Yosemite', 'Grand Canyon', 'Kruger', 'Serengeti', 'Banff', 'Lake District', 'Peak District', 'Fiordland', 'Torres del Paine'] },
  { id: 'waterfall', text: 'A waterfall', q: 'Q34038', prop: 'P31', head: ['Niagara', 'Victoria Falls', 'Iguazu', 'Angel Falls', 'Yosemite Falls', 'Gullfoss', 'Skogafoss', 'Sutherland Falls'] },
  { id: 'desert', text: 'A desert', q: 'Q8514', prop: 'P31', head: ['Sahara', 'Gobi', 'Kalahari', 'Atacama', 'Mojave', 'Arabian', 'Antarctic', 'Sonoran', 'Namib', 'Outback'] },
  { id: 'sea', text: 'A sea', q: 'Q165', prop: 'P31', head: ['Mediterranean', 'Caribbean', 'North Sea', 'Baltic', 'Red Sea', 'Black Sea', 'Dead Sea', 'Adriatic', 'Aegean', 'Coral Sea', 'South China Sea', 'Arabian Sea', 'Caspian', 'Bering'] },
  { id: 'religion', text: 'A religion', q: 'Q9174', prop: 'P31', head: ['Christianity', 'Islam', 'Hinduism', 'Buddhism', 'Judaism', 'Sikhism', 'Taoism', 'Shinto', 'Jainism', 'Bahai', 'Zoroastrianism', 'Confucianism'] },
  { id: 'deity', text: 'A god or goddess', q: 'Q178885', prop: 'P31', head: ['Zeus', 'Athena', 'Odin', 'Thor', 'Ra', 'Isis', 'Shiva', 'Vishnu', 'Amaterasu', 'Quetzalcoatl', 'Anubis', 'Apollo', 'Aphrodite', 'Loki', 'Freya'] },
  { id: 'festival', text: 'A festival', q: 'Q132241', prop: 'P31', head: ['Christmas', 'Diwali', 'Halloween', 'Easter', 'Hanukkah', 'Eid', 'Carnival', 'Oktoberfest', 'Mardi Gras', 'Chinese New Year', 'Holi', 'Passover', 'Thanksgiving', 'Burns Night'] },
  { id: 'martial-art', text: 'A martial art', q: 'Q35991', prop: 'P31', head: ['Karate', 'Judo', 'Taekwondo', 'Kung fu', 'Boxing', 'Wrestling', 'Fencing', 'Aikido', 'Jiu-jitsu', 'Muay Thai', 'Kendo', 'Capoeira', 'Sumo', 'Krav maga', 'Kickboxing'] },
  { id: 'car-brand', text: 'A car brand', q: 'Q786820', prop: 'P31', head: ['Ford', 'Toyota', 'Volkswagen', 'Honda', 'BMW', 'Mercedes', 'Ferrari', 'Porsche', 'Tesla', 'Audi', 'Volvo', 'Fiat', 'Hyundai', 'Kia', 'Nissan', 'Chevrolet', 'Jeep', 'Land Rover'] },
  { id: 'weapon', text: 'A weapon', q: 'Q728', prop: 'P279', head: ['Sword', 'Bow', 'Gun', 'Spear', 'Axe', 'Dagger', 'Cannon', 'Rifle', 'Pistol', 'Club', 'Shield', 'Catapult', 'Crossbow', 'Lance', 'Mace', 'Halberd', 'Trident', 'Sling', 'Boomerang'] },
  { id: 'furniture', text: 'A piece of furniture', q: 'Q14745', prop: 'P279', head: ['Chair', 'Table', 'Bed', 'Sofa', 'Desk', 'Wardrobe', 'Bookshelf', 'Stool', 'Bench', 'Cabinet', 'Dresser', 'Couch', 'Armchair', 'Ottoman', 'Sideboard', 'Chest of drawers', 'Nightstand', 'Coffee table', 'Dining table', 'Rocking chair'] },
  { id: 'virus', text: 'A virus', q: 'Q808', prop: 'P279', head: ['Influenza', 'Coronavirus', 'HIV', 'Ebola', 'Rabies', 'Measles', 'Mumps', 'Smallpox', 'Polio', 'Zika', 'Dengue', 'Norovirus', 'Rotavirus', 'Hepatitis', 'Herpes', 'Chickenpox', 'Rhinovirus'] },
  { id: 'bacterium', text: 'A bacterium', q: 'Q10876', prop: 'P279', head: ['E coli', 'Salmonella', 'Staphylococcus', 'Streptococcus', 'Lactobacillus', 'Tuberculosis', 'Cholera', 'Tetanus', 'Anthrax', 'Botulism', 'Listeria', 'Campylobacter', 'Cyanobacteria', 'MRSA'] },
  { id: 'star', text: 'A star', q: 'Q523', prop: 'P31', head: ['Sun', 'Sirius', 'Polaris', 'Betelgeuse', 'Rigel', 'Vega', 'Antares', 'Aldebaran', 'Proxima Centauri', 'Alpha Centauri', 'Canopus', 'Arcturus', 'Altair', 'Deneb', 'Spica'] },
  { id: 'galaxy', text: 'A galaxy', q: 'Q318', prop: 'P31', head: ['Milky Way', 'Andromeda', 'Triangulum', 'Whirlpool', 'Sombrero', 'Pinwheel', 'Cartwheel', 'Black Eye', 'Cigar', 'Tadpole', 'Hoag', 'Magellanic Cloud'] },
  { id: 'nebula', text: 'A nebula', q: 'Q204193', prop: 'P31', head: ['Orion Nebula', 'Crab Nebula', 'Ring Nebula', 'Eagle Nebula', 'Horsehead', 'Helix', 'Lagoon', 'Trifid', 'Cat Eye', 'Dumbbell', 'Veil', 'Carina'] },
  { id: 'religion-2', text: 'A holiday', q: 'Q1445650', prop: 'P31', head: ['Christmas', 'Easter', 'Diwali', 'Hanukkah', 'Eid', 'Halloween', 'Thanksgiving', 'New Year', 'Independence Day', 'Bastille Day', 'May Day', 'Boxing Day', 'Holi', 'Passover', 'Ramadan'] },
  { id: 'wine', text: 'A wine', q: 'Q282', prop: 'P279', head: ['Red wine', 'White wine', 'Champagne', 'Prosecco', 'Port', 'Sherry', 'Chianti', 'Rioja', 'Bordeaux', 'Burgundy', 'Merlot', 'Cabernet', 'Pinot noir', 'Chardonnay', 'Sauvignon blanc', 'Riesling', 'Malbec', 'Shiraz', 'Rosé', 'Sake'] },
  { id: 'spirit', text: 'A spirit', q: 'Q187266', prop: 'P279', head: ['Whisky', 'Vodka', 'Gin', 'Rum', 'Tequila', 'Brandy', 'Cognac', 'Bourbon', 'Scotch', 'Mezcal', 'Absinthe', 'Sake', 'Soju', 'Baijiu', 'Grappa', 'Pisco', 'Ouzo', 'Schnapps', 'Aquavit', 'Cachaça'] },
  { id: 'tea', text: 'A tea', q: 'Q6097', prop: 'P279', head: ['Black tea', 'Green tea', 'Earl Grey', 'English breakfast', 'Chamomile', 'Peppermint', 'Oolong', 'White tea', 'Pu-erh', 'Matcha', 'Chai', 'Jasmine', 'Rooibos', 'Darjeeling', 'Assam', 'Lapsang', 'Sencha', 'Gyokuro', 'Genmaicha', 'Builders tea'] },
  { id: 'noodle', text: 'A noodle', q: 'Q192874', prop: 'P279', head: ['Spaghetti', 'Ramen', 'Udon', 'Soba', 'Rice noodle', 'Egg noodle', 'Instant noodle', 'Lasagne', 'Fettuccine', 'Linguine', 'Macaroni', 'Pho', 'Pad thai', 'Chow mein', 'Lo mein', 'Vermicelli', 'Glass noodle', 'Shirataki', 'Pici', 'Bucatini'] },
  { id: 'pie', text: 'A pie', q: 'Q134805', prop: 'P279', head: ['Apple pie', 'Pumpkin pie', 'Pecan pie', 'Cherry pie', 'Chicken pot pie', 'Shepherd pie', 'Steak pie', 'Lemon meringue', 'Banoffee', 'Key lime', 'Blueberry pie', 'Mince pie', 'Pork pie', 'Cottage pie', 'Fish pie', 'Custard pie', 'Pecan', 'Mud pie', 'Pizza pie'] },
  { id: 'pastry', text: 'A pastry', q: 'Q47786', prop: 'P279', head: ['Croissant', 'Danish', 'Eclair', 'Profiterole', 'Baklava', 'Strudel', 'Turnover', 'Pain au chocolat', 'Cinnamon roll', 'Donut', 'Churro', 'Cannoli', 'Mille-feuille', 'Palmier', 'Scone', 'Eccles cake', 'Pastel de nata', 'Kouign-amann', 'Bear claw', 'Rugelach'] },
  { id: 'salad', text: 'A salad', q: 'Q9266', prop: 'P279', head: ['Caesar', 'Greek salad', 'Garden salad', 'Potato salad', 'Coleslaw', 'Caprese', 'Nicoise', 'Waldorf', 'Cobb', 'Tabbouleh', 'Pasta salad', 'Fruit salad', 'Egg salad', 'Tuna salad', 'Chicken salad', 'Panzanella', 'Fattoush', 'Olivier', 'Kimchi'] },
  { id: 'stew', text: 'A stew', q: 'Q168322', prop: 'P279', head: ['Beef stew', 'Irish stew', 'Goulash', 'Cassoulet', 'Chili', 'Curry', 'Tagine', 'Ratatouille', 'Bourguignon', 'Casserole', 'Hotpot', 'Gumbo', 'Jambalaya', 'Biryani', 'Paella', 'Risotto', 'Pot-au-feu', 'Lancashire hotpot', 'Scouse', 'Bigos'] },
  { id: 'martial-art-2', text: 'A board sport', q: 'Q1154710', prop: 'P279', head: ['Surfing', 'Skateboarding', 'Snowboarding', 'Skiing', 'Wakeboarding', 'Windsurfing', 'Kitesurfing', 'Paddleboarding', 'Bodyboarding', 'Sandboarding', 'Longboarding', 'Slalom', 'Halfpipe'] },
  { id: 'film-genre', text: 'A film genre', q: 'Q201658', prop: 'P31', head: ['Comedy', 'Drama', 'Horror', 'Action', 'Thriller', 'Romance', 'Science fiction', 'Fantasy', 'Western', 'Musical', 'Documentary', 'Animation', 'Noir', 'War', 'Crime', 'Mystery', 'Adventure', 'Family', 'Superhero', 'Mockumentary'] },
  { id: 'architecture', text: 'An architectural style', q: 'Q32880', prop: 'P31', head: ['Gothic', 'Baroque', 'Art deco', 'Art nouveau', 'Brutalism', 'Modernism', 'Neoclassical', 'Romanesque', 'Victorian', 'Georgian', 'Bauhaus', 'Postmodern', 'Palladian', 'Tudor', 'Colonial', 'Prairie', 'Deconstructivism'] },
  { id: 'religion-building', text: 'A place of worship', q: 'Q16970', prop: 'P31', head: ['Church', 'Mosque', 'Temple', 'Synagogue', 'Cathedral', 'Chapel', 'Abbey', 'Monastery', 'Shrine', 'Stupa', 'Pagoda', 'Gurdwara', 'Mandir', 'Basilica'] },
  { id: 'scientist', text: 'A scientist', q: 'Q901', prop: 'P31', head: ['Newton', 'Einstein', 'Darwin', 'Curie', 'Tesla', 'Edison', 'Galileo', 'Hawking', 'Faraday', 'Pasteur', 'Franklin', 'Lovelace', 'Turing', 'Bohr', 'Feynman'] },
  { id: 'play-theatre', text: 'A play', q: 'Q25379', prop: 'P31', head: ['Hamlet', 'Macbeth', 'Romeo and Juliet', 'Othello', 'King Lear', 'A Midsummer Night Dream', 'Death of a Salesman', 'Waiting for Godot', 'The Crucible', 'Pygmalion', 'Our Town', 'Cats'] },
  { id: 'opera', text: 'An opera', q: 'Q1344', prop: 'P31', head: ['The Magic Flute', 'Carmen', 'La Boheme', 'La Traviata', 'The Marriage of Figaro', 'Don Giovanni', 'Tosca', 'Madama Butterfly', 'Aida', 'The Barber of Seville', 'Rigoletto', 'Turandot'] },
  { id: 'tv-series', text: 'A television series', q: 'Q5398426', prop: 'P31', head: ['The Simpsons', 'Friends', 'The Office', 'Breaking Bad', 'Game of Thrones', 'Seinfeld', 'Doctor Who', 'Star Trek', 'The Sopranos', 'Cheers'] },
  { id: 'novel', text: 'A novel', q: 'Q8261', prop: 'P31', head: ['Pride and Prejudice', '1984', 'Frankenstein', 'Dracula', 'Moby Dick', 'Jane Eyre', 'Great Expectations', 'Don Quixote', 'The Hobbit', 'Dune', 'Beloved', 'Middlemarch'] },
  { id: 'newspaper', text: 'A newspaper', q: 'Q11032', prop: 'P31', head: ['The Times', 'The Guardian', 'New York Times', 'Washington Post', 'Le Monde', 'The Economist', 'Wall Street Journal', 'USA Today', 'The Independent', 'Financial Times'] },
  { id: 'toy', text: 'A toy', q: 'Q11422', prop: 'P279', head: ['Doll', 'Ball', 'Teddy bear', 'Lego', 'Yo-yo', 'Kite', 'Marbles', 'Action figure', 'Puzzle', 'Train set', 'Spinning top', 'Jump rope', 'Hula hoop', 'Slinky', 'Rubik cube', 'Board game', 'Cards', 'Blocks', 'Rocking horse', 'Jack in the box'] },
  { id: 'weapon-2', text: 'A sword', q: 'Q12791', prop: 'P279', head: ['Longsword', 'Katana', 'Sabre', 'Rapier', 'Cutlass', 'Scimitar', 'Broadsword', 'Claymore', 'Falchion', 'Gladius', 'Xiphos', 'Jian', 'Dao', 'Machete', 'Kukri', 'Foil', 'Epee', 'Cavalry sword', 'Short sword', 'Greatsword'] },
  { id: 'furniture-2', text: 'A chair', q: 'Q15026', prop: 'P279', head: ['Armchair', 'Rocking chair', 'Stool', 'Bench', 'Office chair', 'Dining chair', 'Throne', 'Deckchair', 'Wheelchair', 'High chair', 'Recliner', 'Beanbag', 'Pew', 'Sofa', 'Chaise', 'Windsor chair', 'Eames chair', 'Director chair', 'Folding chair', 'Bar stool'] },
  { id: 'muscle', text: 'A muscle', q: 'Q7365', prop: 'P279', head: ['Biceps', 'Triceps', 'Quadriceps', 'Hamstring', 'Calf', 'Glute', 'Pectoral', 'Deltoid', 'Abdominal', 'Latissimus', 'Trapezius', 'Heart', 'Tongue', 'Diaphragm', 'Masseter', 'Soleus', 'Gastrocnemius', 'Sartorius', 'Oblique', 'Forearm'] },
  { id: 'vitamin', text: 'A vitamin', q: 'Q34956', prop: 'P31', head: ['Vitamin A', 'Vitamin B', 'Vitamin C', 'Vitamin D', 'Vitamin E', 'Vitamin K', 'Thiamine', 'Riboflavin', 'Niacin', 'B12', 'Folate', 'Biotin', 'Pantothenic acid', 'Ascorbic acid', 'Retinol', 'Cholecalciferol', 'Tocopherol', 'Cobalamin'] },
  { id: 'hormone', text: 'A hormone', q: 'Q11364', prop: 'P31', head: ['Insulin', 'Adrenaline', 'Cortisol', 'Estrogen', 'Testosterone', 'Melatonin', 'Thyroxine', 'Oxytocin', 'Dopamine', 'Serotonin', 'Progesterone', 'Growth hormone', 'Glucagon', 'Prolactin', 'Aldosterone', 'Leptin', 'Ghrelin', 'Erythropoietin'] },
  { id: 'writing-system', text: 'A writing system', q: 'Q11921', prop: 'P31', head: ['Latin alphabet', 'Cyrillic', 'Arabic script', 'Chinese characters', 'Hiragana', 'Katakana', 'Hangul', 'Devanagari', 'Greek alphabet', 'Hebrew alphabet', 'Runes', 'Hieroglyphs', 'Cuneiform', 'Braille', 'Morse code', 'Ogham', 'Cherokee', 'Ge ez'] },
  { id: 'festival-2', text: 'A public holiday', q: 'Q1197685', prop: 'P31', head: ['Christmas', 'New Year', 'Easter', 'Thanksgiving', 'Independence Day', 'Labour Day', 'May Day', 'Boxing Day', 'Halloween', 'Diwali', 'Hanukkah', 'Eid', 'Bastille Day', 'Canada Day', 'Australia Day', 'Juneteenth', 'Veterans Day', 'Memorial Day'] },
  { id: 'park', text: 'A park', q: 'Q22698', prop: 'P31', head: ['Central Park', 'Hyde Park', 'Regent Park', 'Golden Gate Park', 'Ueno Park', 'Luxembourg Gardens', 'Tiergarten', 'Villa Borghese', 'Stanley Park', 'Phoenix Park'] },
  { id: 'cave', text: 'A cave', q: 'Q35509', prop: 'P31', head: ['Mammoth Cave', 'Carlsbad', 'Waitomo', 'Lascaux', 'Altamira', 'Postojna', 'Son Doong', 'Fingal Cave', 'Blue Grotto', 'Reed Flute'] },
  { id: 'glacier', text: 'A glacier', q: 'Q35666', prop: 'P31', head: ['Perito Moreno', 'Athabasca', 'Franz Josef', 'Vatnajokull', 'Aletsch', 'Jakobshavn', 'Hubbard', 'Columbia Glacier', 'Mer de Glace', 'Fox Glacier'] },
  { id: 'canal', text: 'A canal', q: 'Q12284', prop: 'P31', head: ['Panama Canal', 'Suez Canal', 'Grand Canal', 'Erie Canal', 'Kiel Canal', 'Corinth Canal', 'Manchester Ship Canal', 'Caledonian Canal', 'Canal du Midi', 'Venice canals'] },
  { id: 'tunnel', text: 'A tunnel', q: 'Q44377', prop: 'P31', head: ['Channel Tunnel', 'Gotthard', 'Seikan', 'Mont Blanc tunnel', 'Holland Tunnel', 'Lincoln Tunnel', 'Eisenhower Tunnel', 'Laerdal', 'Simplon', 'Thames Tunnel'] },
  { id: 'dam', text: 'A dam', q: 'Q12323', prop: 'P31', head: ['Hoover Dam', 'Three Gorges', 'Aswan', 'Itaipu', 'Grand Coulee', 'Kariba', 'Glen Canyon', 'Oroville', 'Grande Dixence', 'Bhakra'] },
  { id: 'peninsula', text: 'A peninsula', q: 'Q34763', prop: 'P31', head: ['Iberian', 'Italian', 'Arabian', 'Indian', 'Scandinavian', 'Balkan', 'Korean', 'Florida', 'Baja', 'Yucatan', 'Crimea', 'Kamchatka', 'Cape York', 'Malay', 'Sinai'] },
  { id: 'archipelago', text: 'An archipelago', q: 'Q33837', prop: 'P31', head: ['Hawaii', 'Indonesia', 'Philippines', 'Japan', 'Maldives', 'Seychelles', 'Galapagos', 'Canaries', 'Azores', 'Balearics', 'Hebrides', 'Faroes', 'Aleutians', 'Cyclades', 'Antilles'] },
  { id: 'bay', text: 'A bay', q: 'Q39594', prop: 'P31', head: ['Hudson Bay', 'Bay of Bengal', 'San Francisco Bay', 'Chesapeake', 'Biscay', 'Botany Bay', 'Guanabara', 'Ha Long', 'Fundy', 'Morecambe', 'Cardigan', 'Galway', 'Naples', 'Tokyo Bay'] },
  { id: 'strait', text: 'A strait', q: 'Q37901', prop: 'P31', head: ['Gibraltar', 'Bosphorus', 'Magellan', 'Dover', 'Malacca', 'Hormuz', 'Bering', 'Messina', 'Cook Strait', 'Taiwan Strait', 'Bass Strait', 'Drake Passage', 'Dardanelles', 'Skagerrak'] },
  { id: 'grape', text: 'A grape', q: 'Q10978', prop: 'P31', head: ['Cabernet Sauvignon', 'Merlot', 'Pinot noir', 'Chardonnay', 'Sauvignon blanc', 'Riesling', 'Syrah', 'Malbec', 'Zinfandel', 'Grenache', 'Tempranillo', 'Sangiovese', 'Nebbiolo', 'Pinot grigio', 'Chenin blanc', 'Viognier', 'Gewurztraminer', 'Concord', 'Thompson', 'Muscat'] },
  { id: 'legume', text: 'A legume', q: 'Q145779', prop: 'P279', head: ['Bean', 'Pea', 'Lentil', 'Chickpea', 'Soybean', 'Peanut', 'Black bean', 'Kidney bean', 'Pinto', 'Lima bean', 'Broad bean', 'Green bean', 'Snap pea', 'Split pea', 'Mung bean', 'Adzuki', 'Black eyed pea', 'Fava', 'Edamame', 'Lupin'] },
  { id: 'cereal', text: 'A grain', q: 'Q2995529', prop: 'P279', head: ['Wheat', 'Rice', 'Corn', 'Oats', 'Barley', 'Rye', 'Millet', 'Sorghum', 'Quinoa', 'Buckwheat', 'Spelt', 'Farro', 'Amaranth', 'Teff', 'Wild rice', 'Bulgur', 'Couscous', 'Semolina', 'Bran', 'Polenta'] },
  { id: 'oil', text: 'A cooking oil', q: 'Q42872', prop: 'P279', head: ['Olive oil', 'Vegetable oil', 'Sunflower oil', 'Canola', 'Coconut oil', 'Sesame oil', 'Peanut oil', 'Avocado oil', 'Walnut oil', 'Grapeseed', 'Corn oil', 'Palm oil', 'Butter', 'Ghee', 'Lard', 'Schmaltz', 'Chilli oil', 'Truffle oil'] },
  { id: 'jam', text: 'A jam or preserve', q: 'Q162627', prop: 'P279', head: ['Strawberry jam', 'Raspberry jam', 'Apricot jam', 'Marmalade', 'Grape jelly', 'Blackcurrant', 'Blueberry jam', 'Fig jam', 'Cherry jam', 'Peach jam', 'Plum jam', 'Quince jelly', 'Chutney', 'Lemon curd', 'Honey', 'Apple butter', 'Redcurrant jelly', 'Damson'] },
  { id: 'condiment', text: 'A condiment', q: 'Q201325', prop: 'P279', head: ['Ketchup', 'Mustard', 'Mayonnaise', 'Relish', 'Pickle', 'Hot sauce', 'Soy sauce', 'Vinegar', 'Salt', 'Pepper', 'BBQ sauce', 'Salsa', 'Chutney', 'Horseradish', 'Wasabi', 'Sriracha', 'Tabasco', 'Worcestershire', 'Fish sauce', 'Oyster sauce'] },
  { id: 'sushi', text: 'A sushi', q: 'Q46364', prop: 'P279', head: ['Nigiri', 'Maki', 'Sashimi', 'California roll', 'Temaki', 'Uramaki', 'Chirashi', 'Onigiri', 'Tuna roll', 'Salmon roll', 'Dragon roll', 'Spider roll', 'Rainbow roll', 'Philadelphia roll', 'Spicy tuna', 'Unagi', 'Tamago', 'Ikura', 'Uni', 'Wasabi'] },
  { id: 'curry', text: 'A curry', q: 'Q312470', prop: 'P279', head: ['Chicken tikka masala', 'Vindaloo', 'Korma', 'Rogan josh', 'Thai green curry', 'Thai red curry', 'Massaman', 'Japanese curry', 'Rendang', 'Butter chicken', 'Jalfrezi', 'Madras', 'Saag', 'Dhansak', 'Phanaeng', 'Panang', 'Laksa', 'Dal', 'Keema', 'Balti'] },
  { id: 'sausage', text: 'A sausage', q: 'Q131271', prop: 'P279', head: ['Hot dog', 'Bratwurst', 'Chorizo', 'Salami', 'Pepperoni', 'Cumberland', 'Lincolnshire', 'Black pudding', 'Andouille', 'Kielbasa', 'Mortadella', 'Merguez', 'Chipolata', 'Frankfurter', 'Bologna', 'Saveloy', 'Banger', 'Blood sausage', 'Lap cheong', 'Nduja'] },
  { id: 'cheese-2', text: 'A milk product', q: 'Q185217', prop: 'P279', head: ['Milk', 'Cheese', 'Butter', 'Yogurt', 'Cream', 'Ice cream', 'Ghee', 'Buttermilk', 'Kefir', 'Condensed milk', 'Evaporated milk', 'Whey', 'Curds', 'Clotted cream', 'Sour cream', 'Creme fraiche', 'Paneer', 'Ricotta', 'Cottage cheese', 'Quark'] },
  { id: 'rodent', text: 'A rodent', q: 'Q10850', prop: 'P279', head: ['Mouse', 'Rat', 'Squirrel', 'Beaver', 'Guinea pig', 'Hamster', 'Gerbil', 'Porcupine', 'Capybara', 'Chipmunk', 'Marmot', 'Chinchilla', 'Dormouse', 'Vole', 'Lemming', 'Gopher', 'Agouti', 'Paca', 'Nutria', 'Jerboa'] },
  { id: 'primate', text: 'A primate', q: 'Q7380', prop: 'P279', head: ['Human', 'Chimpanzee', 'Gorilla', 'Orangutan', 'Baboon', 'Macaque', 'Lemur', 'Gibbon', 'Mandrill', 'Capuchin', 'Howler', 'Spider monkey', 'Marmoset', 'Tamarin', 'Tarsier', 'Loris', 'Bonobo', 'Siamang', 'Colobus', 'Proboscis monkey'] },
  { id: 'marsupial', text: 'A marsupial', q: 'Q15385', prop: 'P279', head: ['Kangaroo', 'Koala', 'Wombat', 'Wallaby', 'Opossum', 'Tasmanian devil', 'Quokka', 'Bilby', 'Numbat', 'Bandicoot', 'Sugar glider', 'Possum', 'Tree kangaroo', 'Quoll', 'Pademelon', 'Bettong', 'Potoro', 'Thylacine', 'Cuscus', 'Glider'] },
  { id: 'crustacean', text: 'A crustacean', q: 'Q25364', prop: 'P279', head: ['Crab', 'Lobster', 'Shrimp', 'Prawn', 'Crayfish', 'Barnacle', 'Krill', 'Woodlouse', 'Hermit crab', 'Spider crab', 'King crab', 'Snow crab', 'Langoustine', 'Mantis shrimp', 'Copepod', 'Isopod', 'Amphipod', 'Fiddler crab', 'Blue crab', 'Dungeness'] },
  { id: 'mollusc', text: 'A mollusc', q: 'Q25404', prop: 'P279', head: ['Snail', 'Slug', 'Octopus', 'Squid', 'Clam', 'Oyster', 'Mussel', 'Scallop', 'Cuttlefish', 'Nautilus', 'Abalone', 'Conch', 'Whelk', 'Limpet', 'Chiton', 'Sea slug', 'Giant squid', 'Vampire squid', 'Geoduck', 'Cockle'] },
  { id: 'tea-2', text: 'A coffee drink', q: 'Q8486', prop: 'P279', head: ['Espresso', 'Americano', 'Latte', 'Cappuccino', 'Mocha', 'Macchiato', 'Flat white', 'Cortado', 'Affogato', 'Cold brew', 'Iced coffee', 'Filter coffee', 'Turkish coffee', 'Irish coffee', 'Ristretto', 'Lungo', 'Doppio', 'Red eye', 'Vienna coffee', 'Cafe au lait'] },
];
CATALOG.push(...require('./fathom-fun'));

function cleanLabel(value) {
  if (!value || typeof value !== 'string') return null;
  let text = value.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^Q\d+$/i.test(text)) return null;
  if (text.length < 2 || text.length > 42) return null;
  if (/list of|disambiguation|cuisine$|category:/i.test(text)) return null;
  if (!/[a-z]/i.test(text)) return null;
  const digits = text.match(/\d/g);
  if (digits && digits.length > 2) return null;
  return text.replace(/^(.)/, (letter) => letter.toUpperCase());
}

function weightForRank(index, total) {
  if (index === total - 1) return 1;
  if (index < 4) return 1000 - index * 40;
  if (index < 8) return 550 - (index - 4) * 30;
  if (index < 16) return 280 - (index - 8) * 8;
  if (index < 30) return 140 - (index - 16) * 3;
  const span = Math.max(1, total - 31);
  const t = (index - 30) / span;
  return Math.max(6, Math.round(70 - t * 64));
}

const CACHE_PATH = '/tmp/fathom-wikidata-cache.json';
const nameCache = fs.existsSync(CACHE_PATH) ? JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8')) : {};

function rememberCache() {
  fs.writeFileSync(CACHE_PATH, JSON.stringify(nameCache));
}

async function queryNames(prop, qid) {
  const cacheKey = `${prop}:${qid}`;
  if (nameCache[cacheKey]) return nameCache[cacheKey];
  const query = `SELECT ?itemLabel ?sitelinks WHERE { ?item wdt:${prop} wd:${qid} . ?item wikibase:sitelinks ?sitelinks . FILTER(?sitelinks >= 2) SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } ORDER BY DESC(?sitelinks) LIMIT 300`;
  const url = `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`;
  let response;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    response = await fetch(url, { headers: { 'User-Agent': 'FathomBank/1.0 (local static build)', Accept: 'application/sparql-results+json' } });
    if (response.ok) break;
    await new Promise((resolve) => setTimeout(resolve, 800 * (attempt + 1)));
  }
  if (!response.ok) throw new Error(`${qid} ${response.status}`);
  const data = await response.json();
  const names = data.results.bindings.map((row) => cleanLabel(row.itemLabel && row.itemLabel.value)).filter(Boolean);
  nameCache[cacheKey] = names;
  rememberCache();
  return names;
}

async function fetchNames(entry) {
  if (!entry.q) return [];
  let names = await queryNames(entry.prop, entry.q);
  if (names.length < 30) {
    const other = entry.prop === 'P31' ? 'P279' : 'P31';
    const more = await queryNames(other, entry.q);
    names = [...names, ...more];
  }
  return names;
}

function buildPrompt(entry, fetched) {
  const seen = new Map();
  const add = (name, aliases = []) => {
    const clean = cleanLabel(name);
    if (!clean) return;
    const key = normalize(clean);
    if (!key) return;
    const extra = (entry.aliases && entry.aliases[key]) || [];
    if (seen.has(key)) {
      seen.get(key).aliases.push(...aliases, ...extra);
      return;
    }
    seen.set(key, { name: clean, aliases: [...aliases, ...extra] });
  };
  for (const name of entry.head || []) add(name);
  for (const name of fetched) add(name);
  let answers = [...seen.values()];
  if (entry.id === 'tree') {
    for (const answer of answers) {
      if (!normalize(answer.name).endsWith(' tree')) answer.aliases.push(`${answer.name} tree`);
    }
  }
  const keys = new Set();
  const kept = [];
  for (const answer of answers) {
    const nameKey = normalize(answer.name);
    if (!nameKey || keys.has(nameKey)) continue;
    answer.aliases = [...new Set(answer.aliases.map((alias) => alias.trim()).filter(Boolean))].filter((alias) => {
      const key = normalize(alias);
      return key && key !== nameKey && !keys.has(key);
    });
    keys.add(nameKey);
    for (const alias of answer.aliases) keys.add(normalize(alias));
    kept.push(answer);
  }
  if (kept.length < 30) return null;
  answers = kept.map((answer, index) => ({
    name: answer.name,
    weight: weightForRank(index, kept.length),
    aliases: answer.aliases,
  }));
  return {
    id: entry.id,
    text: entry.text,
    type: entry.type || 'classic',
    difficulty: entry.difficulty || (entry.type === 'curveball' ? 'hard' : entry.type === 'playful' ? 'medium' : 'easy'),
    group: entry.group || groupOf(entry.id, entry.text),
    answers,
  };
}

function groupOf(id, text) {
  const blob = `${id} ${text}`.toLowerCase();
  if (/drink|coffee|tea|cocktail|beer|wine|juice|soda|spirit/.test(blob)) return 'drink';
  if (/dessert|fruit|vegetable|cheese|bread|cake|soup|pizza|pasta|sauce|nut|herb|spice|meat|food|chocolate|biscuit|candy|jam|pie|salad|sushi|curry|sausage|breakfast|cereal|sandwich|toast|crisp|sweet|topping|flavour|flavor|milk/.test(blob)) return 'food';
  if (/dog|cat|bird|mammal|insect|fish|snake|horse|dinosaur|animal|rodent|primate|marsupial|crustacean|mollusc|shark|whale|butterfly|beetle|spider|reptile|amphibian|pokemon|creature/.test(blob)) return 'animal';
  if (/tree|flower|plant|garden|leaf|forest/.test(blob)) return 'plant';
  if (/country|city|capital|river|mountain|island|lake|volcano|london|county|state|park|beach|castle|bridge|museum|airport|stadium|desert|sea|waterfall|glacier|canal|town|village|borough/.test(blob)) return 'place';
  if (/scientist|painter|writer|actor|president|monarch|emperor|pharaoh|queen|king|job|occupation|philosopher|mathematician/.test(blob)) return 'people';
  if (/sport|premier|olympic|athlete|club/.test(blob) && !/nightclub|club sandwich/.test(blob)) return 'sport';
  if (/instrument|song|music|band|album|composer/.test(blob)) return 'music';
  if (/film|movie|disney|villain|television|character|anime|cartoon/.test(blob)) return 'screen';
  if (/game|board|chess|card game/.test(blob)) return 'game';
  if (/word|rhyme|letter|spell|palindrome/.test(blob)) return 'word';
  if (/element|bone|muscle|vitamin|planet|star|galaxy|science|chemical|hormone|virus|bacterium/.test(blob)) return 'science';
  if (/yellow|colour|color|weather|cloud|season/.test(blob)) return 'nature';
  if (/handbag|pocket|fridge|kitchen|tool|furniture|clothing|shoe|hat|room/.test(blob)) return 'home';
  if (/battle|war|empire|ancient|history|castle/.test(blob)) return 'history';
  if (/name|surname/.test(blob)) return 'name';
  return 'object';
}

async function pool(items, size, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  async function run() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await worker(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: size }, run));
  return results;
}

async function main() {
  const fetched = await pool(CATALOG, 4, async (entry) => {
    if (!entry.q) return [];
    try {
      const names = await fetchNames(entry);
      console.log(`${entry.id}: ${names.length} from Wikidata`);
      return names;
    } catch (error) {
      console.warn(`${entry.id}: ${error.message}`);
      return [];
    }
  });
  const bank = [];
  const skipped = [];
  CATALOG.forEach((entry, index) => {
    const prompt = buildPrompt(entry, fetched[index]);
    if (!prompt) skipped.push(`${entry.id} (${(entry.head || []).length + fetched[index].length})`);
    else bank.push(prompt);
  });
  fs.writeFileSync(OUT, JSON.stringify(bank));
  const answers = bank.reduce((sum, prompt) => sum + prompt.answers.length, 0);
  console.log(`wrote ${bank.length} prompts, ${answers} answers`);
  if (skipped.length) console.log('skipped', skipped.join(', '));
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
