// Each row is a question, then four hand-rated bands. / separates accepted aliases.
// Optional ~ notes are shown after a correct answer, never in the prompt.
const worldQuiz = [
['World','Name a country the Equator crosses on land.',
'Brazil|Kenya|Ecuador','Indonesia|Colombia|Uganda','Somalia|DR Congo/DRC/Democratic Republic of the Congo','Gabon|Congo/Republic of the Congo|São Tomé and Príncipe/Sao Tome'],
['World','Name a country that borders Germany.',
'France|Poland','Austria|Netherlands|Switzerland','Denmark|Belgium','Czechia|Luxembourg'],
['World','Name a country that borders China by land.',
'India|Russia','Mongolia|Nepal|North Korea|Pakistan|Vietnam','Afghanistan|Kazakhstan|Myanmar|Bhutan','Laos|Kyrgyzstan|Tajikistan'],
['World','Name a country that borders Brazil.',
'Argentina|Peru','Colombia|Venezuela|Uruguay','Paraguay|Bolivia|France/French Guiana~via French Guiana','Guyana|Suriname'],
['World','Name a landlocked country.',
'Switzerland|Austria|Mongolia|Nepal','Afghanistan|Armenia|Azerbaijan|Belarus|Bolivia|Czechia|Ethiopia|Hungary|Kazakhstan|Luxembourg|Serbia|Slovakia|Uganda|Vatican City|Zimbabwe',
'Andorra|Bhutan|Botswana|Chad|Kosovo|Laos|Liechtenstein|Mali|Moldova|Niger|North Macedonia|Paraguay|Rwanda|San Marino|South Sudan|Uzbekistan|Zambia',
'Burkina Faso|Burundi|Central African Republic|Eswatini|Kyrgyzstan|Lesotho|Malawi|Tajikistan|Turkmenistan'],
['World','Name a country larger than one million square kilometres.',
'Russia|United States|Canada|China|Australia|Brazil','India|Argentina|Mexico|Egypt|South Africa|Saudi Arabia|Indonesia','Iran|Algeria|Kazakhstan|Peru|Colombia|Mongolia|Sudan|DR Congo|Ethiopia','Chad|Libya|Mali|Niger|Mauritania|Angola|Bolivia'],
['World','Name a country on the Mediterranean Sea.',
'France|Spain|Italy|Greece','Türkiye|Egypt|Israel|Morocco|Croatia','Cyprus|Albania|Malta|Tunisia|Lebanon|Monaco|Libya','Algeria|Slovenia|Montenegro|Bosnia and Herzegovina|Syria|Palestine/Gaza'],
['World','Name a country where the main currency is a peso.',
'Mexico','Argentina|Philippines','Chile|Colombia|Cuba','Dominican Republic|Uruguay'],
['World','Name one of the 19 individual countries in the G20.',
'United States|United Kingdom|China|Germany','France|Japan|Italy|India|Canada|Russia','Brazil|Australia|South Korea|Mexico|Saudi Arabia','Türkiye|Argentina|South Africa|Indonesia'],
['World','Name a country that uses the euro in 2026.',
'France|Germany|Italy|Spain','Portugal|Greece|Ireland|Netherlands|Belgium|Austria','Croatia|Finland|Estonia|Cyprus|Malta|Monaco|Luxembourg|Bulgaria','Latvia|Lithuania|Slovakia|Slovenia|San Marino|Andorra|Vatican City|Montenegro|Kosovo'],
['World','Name a country where people drive on the left.',
'United Kingdom|Australia|Japan|India','Ireland|South Africa|Thailand|New Zealand|Singapore|Jamaica|Pakistan|Indonesia',
'Malaysia|Bangladesh|Malta|Cyprus|Mauritius|Kenya|Sri Lanka|Barbados|Bahamas|Nepal|Fiji|Tanzania|Uganda|Zimbabwe|Maldives|Trinidad and Tobago|Botswana|Zambia',
'Antigua and Barbuda|Bhutan|Brunei|Dominica|Eswatini|Grenada|Guyana|Kiribati|Lesotho|Malawi|Mozambique|Namibia|Nauru|Papua New Guinea|Saint Kitts and Nevis|Saint Lucia|Saint Vincent and the Grenadines|Samoa|Seychelles|Solomon Islands|Suriname|Timor-Leste|Tonga|Tuvalu'],
['World','Name a country with only red and white on its flag.',
'Canada|Japan|England','Switzerland|Poland|Denmark|Austria|Indonesia|Türkiye','Monaco|Singapore|Bahrain|Tunisia|Peru|Georgia','Latvia|Tonga'],
['World','Name a Spanish-speaking country in South America.',
'Argentina|Colombia','Chile|Peru','Venezuela|Uruguay|Bolivia','Paraguay|Ecuador'],
['World','Name a European capital on the Danube.',
'Vienna~Austria','Budapest~Hungary','Belgrade~Serbia','Bratislava~Slovakia'],
['World','Name a country on the Nile, White Nile or Blue Nile.',
'Egypt','Sudan','Uganda|Ethiopia','South Sudan'],
['World','Name a US state that borders Canada.',
'New York|Alaska','Washington|Michigan|Maine|Montana','Minnesota|North Dakota|Vermont|Idaho','New Hampshire|Ohio~on Lake Erie|Pennsylvania~on Lake Erie'],
['World','Name a US state that touches the Mississippi River.',
'Mississippi|Louisiana','Minnesota|Tennessee|Missouri','Illinois|Arkansas|Kentucky','Wisconsin|Iowa'],
['World','Name one of the original 13 US states.',
'New York|Massachusetts','Pennsylvania|Virginia|New Jersey|Georgia','Maryland|Connecticut|North Carolina|South Carolina','Delaware|New Hampshire|Rhode Island'],
['Sport','Name a city that hosted the Summer Olympics by 2024.',
'London~1908, 1948, 2012|Paris~1900, 1924, 2024|Tokyo~1964, 2020|Los Angeles/LA~1932, 1984',
'Beijing~2008|Sydney~2000|Athens~1896, 2004|Rio de Janeiro/Rio~2016|Barcelona~1992|Berlin~1936|Rome~1960',
'Atlanta~1996|Moscow~1980|Seoul~1988|Mexico City~1968|Munich~1972|Melbourne~1956|Montreal~1976',
'St Louis/Saint Louis~1904|Antwerp~1920|Amsterdam~1928|Helsinki~1952|Stockholm~1912 and 1956 equestrian events'],
['Sport','Name a country that hosted the men’s football World Cup by 2022.',
'Brazil~1950, 2014|Qatar~2022|Russia~2018|Germany/West Germany~1974, 2006',
'France~1938, 1998|England/UK/United Kingdom~1966|United States~1994|South Africa~2010|Italy~1934, 1990|Spain~1982',
'Mexico~1970, 1986|Japan~2002|South Korea~2002|Argentina~1978',
'Uruguay~1930|Chile~1962|Switzerland~1954|Sweden~1958'],
['Sport','Name a country that won the men’s football World Cup by 2022.',
'Brazil|Argentina','Germany/West Germany|France|England','Spain|Italy','Uruguay'],
['Sport','Name a club that won the men’s European Cup or Champions League by 2025.',
'Real Madrid|Barcelona/Barca|Liverpool|Manchester United/Man United/Man Utd',
'Chelsea|Bayern Munich/Bayern|Manchester City/Man City|AC Milan/Milan|Inter Milan/Inter|Paris Saint-Germain/PSG|Juventus',
'Ajax|Porto|Borussia Dortmund/Dortmund|Nottingham Forest/Forest|Aston Villa|Celtic|Benfica',
'Feyenoord|Hamburg/Hamburger SV|Steaua Bucharest/Steaua/FCSB|PSV Eindhoven/PSV|Red Star Belgrade/Red Star/Crvena Zvezda|Marseille/Olympique de Marseille'],
['Sport','Name a Formula 1 world champion from 1950 to 2024.',
'Lewis Hamilton/Hamilton|Max Verstappen/Verstappen|Michael Schumacher/Schumacher|Ayrton Senna/Senna',
'Sebastian Vettel/Vettel|Fernando Alonso/Alonso|Nico Rosberg/Rosberg|Jenson Button/Button|Kimi Räikkönen/Raikkonen|Niki Lauda/Lauda|Alain Prost/Prost|James Hunt/Hunt',
'Damon Hill|Graham Hill|Nigel Mansell/Mansell|Jackie Stewart/Stewart|Mika Häkkinen/Hakkinen|Juan Manuel Fangio/Fangio|Jim Clark/Clark|Nelson Piquet/Piquet|Jacques Villeneuve/Villeneuve|Mario Andretti/Andretti|Keke Rosberg',
'Giuseppe Farina/Nino Farina/Farina|Alberto Ascari/Ascari|Mike Hawthorn/Hawthorn|Jack Brabham/Brabham|Phil Hill|John Surtees/Surtees|Denny Hulme/Hulme|Jochen Rindt/Rindt|Emerson Fittipaldi/Fittipaldi|Jody Scheckter/Scheckter|Alan Jones/Jones'],
['Sport','Name a country that won the men’s football Euros by 2024.',
'Spain|Portugal|Italy','Germany/West Germany|France','Netherlands|Greece|Denmark','Soviet Union/USSR|Czechoslovakia'],
['Sport','Name a Winter Olympics host country through 2022.',
'United States|Canada|China|Russia','France|Italy|Japan|Norway','Austria|Switzerland|South Korea|Germany','Yugoslavia~Sarajevo, 1984'],
['Sport','Name an event in the Olympic decathlon.',
'100 metres/100m|Long jump|High jump','Javelin/Javelin throw|Shot put|Discus/Discus throw','Pole vault|400 metres/400m','110 metres hurdles/110m hurdles/110 hurdles|1500 metres/1500m'],
['Culture','Name a film that won Best Picture at the Oscars from 1990 to 2025.',
'Titanic~1998|Oppenheimer~2024|Forrest Gump~1995|Gladiator~2001|The Lord of the Rings: The Return of the King/Return of the King/LOTR Return of the King~2004',
'Parasite~2020|The Departed~2007|Schindler’s List~1994|The Silence of the Lambs~1992|Braveheart~1996|Slumdog Millionaire~2009|The King’s Speech~2011|Everything Everywhere All at Once/EEAAO~2023|Anora~2025',
'A Beautiful Mind~2002|American Beauty~2000|Chicago~2003|No Country for Old Men~2008|12 Years a Slave/Twelve Years a Slave~2014|The Shape of Water~2018|Green Book~2019|Million Dollar Baby~2005|Moonlight~2017|Birdman~2015|Spotlight~2016',
'Driving Miss Daisy~1990|Dances with Wolves~1991|Unforgiven~1993|The English Patient~1997|Shakespeare in Love~1999|Crash~2006|The Hurt Locker~2010|The Artist~2012|Argo~2013|Nomadland~2021|CODA~2022'],
['Culture','Name a Pixar film released before 2025.',
'Toy Story|Finding Nemo|Cars|Inside Out|The Incredibles',
'Up|Ratatouille|Monsters Inc|Toy Story 2/Toy Story Two|Toy Story 3/Toy Story Three|Toy Story 4/Toy Story Four|WALL-E|Inside Out 2|Coco',
'A Bug’s Life|Finding Dory|Brave|Cars 2|Cars 3|Monsters University|Incredibles 2/The Incredibles 2|Soul|Luca',
'The Good Dinosaur|Onward|Turning Red|Lightyear|Elemental'],
['Culture','Name a film that won the animated feature Oscar by 2025.',
'Shrek|Frozen|Finding Nemo|Toy Story 3|The Incredibles',
'Up|Ratatouille|Coco|WALL-E|Inside Out|Spirited Away|Toy Story 4|Encanto',
'Soul|Zootopia/Zootropolis|Big Hero 6|Brave|Spider-Man: Into the Spider-Verse/Into the Spider-Verse|Happy Feet',
'Rango|Wallace and Gromit: The Curse of the Were-Rabbit/The Curse of the Were Rabbit/Wallace and Gromit|Guillermo del Toro’s Pinocchio/Pinocchio|The Boy and the Heron|Flow'],
['Culture','Name an actor who played James Bond in an Eon film.',
'Daniel Craig/Craig','Sean Connery/Connery|Pierce Brosnan/Brosnan','Roger Moore/Moore','Timothy Dalton/Dalton|George Lazenby/Lazenby'],
['Culture','Name a feature film Christopher Nolan directed before 2025.',
'Inception|Interstellar|Oppenheimer|The Dark Knight','Dunkirk|Tenet|Batman Begins','The Dark Knight Rises|Memento|The Prestige','Insomnia|Following'],
['Culture','Name a Beatles studio album.',
'Abbey Road|The Beatles/The White Album/White Album','Let It Be|Help!|Sgt Pepper’s Lonely Hearts Club Band/Sgt Pepper/Sergeant Pepper|Revolver','Rubber Soul|A Hard Day’s Night|Yellow Submarine|Magical Mystery Tour','Please Please Me|With the Beatles|Beatles for Sale'],
['Culture','Name a Taylor Swift studio album released by the end of 2024, excluding re-recordings.',
'1989|Red','Lover|Fearless|Reputation','Midnights|Folklore|Speak Now','Evermore|Taylor Swift/Debut|The Tortured Poets Department/TTPD'],
['Culture','Name one of the four Beatles on Abbey Road.',
'John Lennon/Lennon','Paul McCartney/McCartney','Ringo Starr/Ringo/Richard Starkey','George Harrison/Harrison'],
['Culture','Name a Super Bowl halftime headliner from 2010 to 2025.',
'Rihanna|Beyoncé|Kendrick Lamar|Usher|Eminem',
'Lady Gaga|Bruno Mars|Shakira|Jennifer Lopez/JLo|Katy Perry|The Weeknd|Snoop Dogg/Snoop',
'Dr Dre|Mary J Blige|Justin Timberlake|Coldplay|Madonna','Maroon 5|The Who|Black Eyed Peas/The Black Eyed Peas'],
['Culture','Name a book in the original seven Harry Potter novels.',
'Philosopher’s Stone/Sorcerer’s Stone/The Philosopher’s Stone/The Sorcerer’s Stone','Chamber of Secrets/The Chamber of Secrets|Prisoner of Azkaban/The Prisoner of Azkaban','Goblet of Fire/The Goblet of Fire|Deathly Hallows/The Deathly Hallows','Order of the Phoenix/The Order of the Phoenix|Half-Blood Prince/The Half Blood Prince'],
['Culture','Name a play by Shakespeare.',
'Romeo and Juliet|Hamlet|Macbeth',
'Othello|King Lear|A Midsummer Night’s Dream|The Tempest|Julius Caesar|Much Ado About Nothing',
'Twelfth Night/12th Night|The Merchant of Venice|The Taming of the Shrew|Antony and Cleopatra|As You Like It|Richard III/Richard 3|Henry V/Henry 5|The Comedy of Errors|The Winter’s Tale',
'All’s Well That Ends Well|Coriolanus|Cymbeline|Henry IV Part 1/Henry 4 part 1/Henry IV|Henry IV Part 2/Henry 4 part 2|Henry VI Part 1/Henry 6 part 1/Henry VI|Henry VI Part 2/Henry 6 part 2|Henry VI Part 3/Henry 6 part 3|Henry VIII/Henry 8|King John|Love’s Labour’s Lost|Measure for Measure|The Merry Wives of Windsor|Pericles|Richard II/Richard 2|Timon of Athens|Titus Andronicus|Troilus and Cressida|The Two Gentlemen of Verona|The Two Noble Kinsmen'],
['History','Name a US president who served at any point from 1900 to 1999.',
'John F Kennedy/JFK/Kennedy|Bill Clinton/Clinton|Richard Nixon/Nixon|Ronald Reagan/Reagan',
'Franklin D Roosevelt/FDR/Franklin Roosevelt|Theodore Roosevelt/Teddy Roosevelt|George H W Bush/George Bush/Bush|Jimmy Carter/Carter',
'Harry Truman/Harry S Truman/Truman|Dwight Eisenhower/Dwight D Eisenhower/Eisenhower|Woodrow Wilson/Wilson|Lyndon B Johnson/LBJ/Lyndon Johnson/Johnson|Gerald Ford/Ford',
'William McKinley/McKinley|William Howard Taft/Taft|Warren G Harding/Harding|Calvin Coolidge/Coolidge|Herbert Hoover/Hoover'],
['History','Name a UK prime minister who served between 1945 and 2024.',
'Winston Churchill/Churchill|Margaret Thatcher/Thatcher|Boris Johnson/Boris/Johnson|Tony Blair/Blair',
'David Cameron/Cameron|Rishi Sunak/Sunak|Keir Starmer/Starmer|Liz Truss/Truss|Theresa May/May',
'Gordon Brown/Brown|John Major/Major|Harold Wilson/Wilson|Clement Attlee/Attlee',
'Anthony Eden/Eden|Harold Macmillan/Macmillan|Alec Douglas-Home/Douglas Home|Edward Heath/Ted Heath/Heath|James Callaghan/Callaghan'],
['History','Name one of the New Seven Wonders of the World voted for in 2007.',
'Great Wall of China/Great Wall|Taj Mahal','Colosseum/Coliseum|Christ the Redeemer','Machu Picchu|Petra','Chichén Itzá'],
['History','Name a country that contains one of the New Seven Wonders of the World.',
'China~Great Wall|India~Taj Mahal','Italy~Colosseum|Brazil~Christ the Redeemer','Peru~Machu Picchu|Mexico~Chichén Itzá','Jordan~Petra'],
['History','Name a language officially used by the United Nations.',
'English','French|Spanish','Chinese/Mandarin|Russian','Arabic'],
['History','Name a country that was a founding member of the European Economic Community in 1957.',
'France','Germany/West Germany|Italy','Belgium|Netherlands','Luxembourg'],
['History','Name a former republic of the Soviet Union.',
'Russia|Ukraine','Belarus|Latvia|Lithuania|Estonia|Kazakhstan','Georgia|Armenia|Azerbaijan|Uzbekistan|Moldova','Kyrgyzstan|Tajikistan|Turkmenistan'],
['History','Name one of Henry VIII’s six wives.',
'Anne Boleyn/Boleyn','Catherine of Aragon/Katherine of Aragon','Jane Seymour/Seymour|Anne of Cleves','Catherine Howard/Katherine Howard/Kathryn Howard|Catherine Parr/Katherine Parr'],
['Science & life','Name an astronaut who walked on the Moon.',
'Neil Armstrong/Armstrong~Apollo 11','Buzz Aldrin/Aldrin/Edwin Aldrin~Apollo 11',
'Pete Conrad/Charles Conrad/Conrad~Apollo 12|Alan Shepard/Shepard~Apollo 14|Gene Cernan/Eugene Cernan/Cernan~Apollo 17|David Scott/Dave Scott/Scott~Apollo 15',
'Alan Bean/Bean~Apollo 12|Edgar Mitchell/Mitchell~Apollo 14|James Irwin/Jim Irwin/Irwin~Apollo 15|John Young/Young~Apollo 16|Charles Duke/Charlie Duke/Duke~Apollo 16|Harrison Schmitt/Schmitt~Apollo 17'],
['Science & life','Name a planet in our solar system with at least one moon.',
'Earth|Mars','Jupiter|Saturn','Neptune','Uranus'],
['Science & life','Name one of the four largest moons of Jupiter.',
'Europa','Io','Ganymede','Callisto'],
['Science & life','Name one of the five oceans.',
'Pacific Ocean/Pacific','Atlantic Ocean/Atlantic','Indian Ocean/Indian','Southern Ocean/Southern/Antarctic Ocean|Arctic Ocean/Arctic'],
['Science & life','Name a Great Lake of North America.',
'Lake Michigan/Michigan','Lake Superior/Superior','Lake Erie/Erie|Lake Ontario/Ontario','Lake Huron/Huron'],
['Science & life','Name a species of bear alive today.',
'Polar bear/Polar|Giant panda/Panda/Panda bear','Brown bear/Grizzly bear/Grizzly|American black bear/Black bear','Asian black bear/Asiatic black bear/Moon bear|Sun bear','Sloth bear|Spectacled bear/Andean bear'],
['Science & life','Name an animal in the Chinese zodiac.',
'Dragon|Tiger|Rat','Snake|Horse|Monkey|Rabbit','Dog|Pig/Boar|Ox','Rooster/Chicken|Goat/Sheep/Ram'],
['Science & life','Name one of the 12 signs of the Western zodiac.',
'Leo|Aries|Gemini','Scorpio|Taurus|Virgo|Cancer','Libra|Pisces|Aquarius','Sagittarius|Capricorn'],
['Sport','Name a colour of the five Olympic rings.',
'Blue|Red','Yellow','Green','Black'],
['World','Name a country whose capital starts with the same letter.',
'Mexico~Mexico City|Brazil~Brasília|Singapore~Singapore|Sweden~Stockholm',
'Belgium~Brussels|Monaco~Monaco|Luxembourg~Luxembourg|Panama~Panama City|Kuwait~Kuwait City|Vatican City~Vatican City',
'Algeria~Algiers|Tunisia~Tunis|South Korea~Seoul|Maldives~Malé|Guatemala~Guatemala City|Barbados~Bridgetown|Andorra~Andorra la Vella|Belize~Belmopan',
'Brunei~Bandar Seri Begawan|Djibouti~Djibouti|Guyana~Georgetown|Marshall Islands~Majuro|Mozambique~Maputo|Niger~Niamey|Papua New Guinea~Port Moresby|São Tomé and Príncipe~São Tomé|San Marino~San Marino'],
['World','Name a capital city of a South American country.',
'Buenos Aires~Argentina|Brasília~Brazil','Santiago~Chile|Lima~Peru|Bogotá~Colombia',
'Quito~Ecuador|Caracas~Venezuela|Montevideo~Uruguay|La Paz~Bolivia, seat of government',
'Sucre~Bolivia, constitutional capital|Asunción~Paraguay|Georgetown~Guyana|Paramaribo~Suriname'],
['World','Name a capital of an EU member country.',
'Paris~France|Berlin~Germany|Rome~Italy|Madrid~Spain',
'Dublin~Ireland|Amsterdam~Netherlands|Brussels~Belgium|Vienna~Austria|Lisbon~Portugal|Athens~Greece|Stockholm~Sweden|Copenhagen~Denmark',
'Prague~Czechia|Budapest~Hungary|Warsaw~Poland|Helsinki~Finland|Zagreb~Croatia|Bucharest~Romania|Sofia~Bulgaria|Luxembourg/Luxembourg City~Luxembourg',
'Tallinn~Estonia|Vilnius~Lithuania|Riga~Latvia|Valletta~Malta|Bratislava~Slovakia|Nicosia~Cyprus|Ljubljana~Slovenia'],
['World','Name an independent country in the Caribbean made up of islands.',
'Jamaica|Cuba|Bahamas','Dominican Republic|Haiti|Barbados|Trinidad and Tobago','Saint Lucia|Antigua and Barbuda|Grenada','Saint Kitts and Nevis|Saint Vincent and the Grenadines|Dominica'],
['World','Name a US state with a Pacific Ocean coastline.',
'California','Hawaii','Alaska|Washington','Oregon'],
['Sport','Name a men’s ODI Cricket World Cup winner by 2023.',
'India|Australia','England/UK','Pakistan|West Indies','Sri Lanka'],
['Sport','Name a city that hosted the men’s World Cup final between 1966 and 2022.',
'London~1966|Saint-Denis/Paris~1998, Paris area','Mexico City~1970 and 1986|Rio de Janeiro/Rio~2014|Berlin~2006|Moscow~2018','Madrid~1982|Munich~1974|Rome~1990|Buenos Aires~1978|Johannesburg~2010','Yokohama~2002|Pasadena/Los Angeles/LA~1994|Lusail~2022'],
['Sport','Name a country that won the FIFA Women’s World Cup by 2023.',
'United States/USWNT','Spain|Germany','Japan','Norway'],
['Sport','Name a country that hosted a Formula 1 race in 2024.',
'United Kingdom/Britain/England|Monaco|Italy|United States','Australia|Spain|Canada|Japan|Brazil|Netherlands|Belgium|United Arab Emirates/Abu Dhabi',
'Singapore|Mexico|China|Austria|Saudi Arabia|Bahrain','Azerbaijan|Hungary|Qatar'],
['Sport','Name a city that hosts a tennis Grand Slam.',
'London/Wimbledon~Wimbledon','New York/New York City/NYC~US Open','Paris~French Open','Melbourne~Australian Open'],
['Science & life','Name a chess piece that can move more than one square in a single move.',
'Queen','Rook/Castle|Bishop','Knight/Horse','Pawn~on its first move|King~when castling'],
['World','Name a London Underground line that stops at King’s Cross St Pancras.',
'Northern','Piccadilly|Victoria','Circle','Metropolitan|Hammersmith and City'],
['Science & life','Name a Nobel Prize category, including the economics prize.',
'Peace/Nobel Peace Prize','Literature|Physics','Chemistry|Medicine/Physiology or Medicine','Economics/Economic Sciences'],
['Science & life','Name one of the five French mother sauces.',
'Béchamel/White sauce','Hollandaise','Tomate/Tomato/Tomato sauce','Velouté|Espagnole/Brown sauce'],
['Science & life','Name one of the five basic tastes.',
'Sweet/Sweetness','Salty/Salt/Saltiness|Sour/Sourness','Bitter/Bitterness','Umami/Savoury/Savory'],
['World','Name a country that ends in “stan”.',
'Pakistan','Afghanistan|Kazakhstan','Uzbekistan','Kyrgyzstan|Turkmenistan|Tajikistan'],
['Sport','Name a football team that reached a men’s World Cup final by 2022.',
'England|Brazil|Argentina|France','Italy|Germany/West Germany|Spain','Netherlands|Croatia|Uruguay','Sweden|Hungary|Czechoslovakia'],
['World','Name a country with a coastline on the Black Sea.',
'Russia','Ukraine|Türkiye','Bulgaria|Romania','Georgia'],
['World','Name a country starting with the letter J, K or L.',
'Japan|Jamaica|Kenya','Jordan|Kazakhstan|Lebanon|Luxembourg|Libya','Kuwait|Latvia|Lithuania|Laos|Kosovo','Kiribati|Kyrgyzstan|Lesotho|Liberia|Liechtenstein'],
['World','Name a US state that starts with M.',
'Massachusetts|Michigan','Minnesota|Mississippi','Missouri|Maine','Montana|Maryland'],
['World','Name a US state with two words in its name.',
'New York|New Jersey','North Carolina|South Carolina|New Mexico','North Dakota|South Dakota|West Virginia','New Hampshire|Rhode Island'],
['World','Name a country that borders the Caspian Sea.',
'Russia','Iran','Kazakhstan|Azerbaijan','Turkmenistan'],
['Culture','Name a film in the Jurassic series released by 2022.',
'Jurassic Park','Jurassic World','The Lost World: Jurassic Park/The Lost World/Jurassic Park 2|Jurassic Park III/Jurassic Park 3','Jurassic World: Fallen Kingdom/Fallen Kingdom|Jurassic World Dominion/Dominion'],
['Culture','Name a song on Adele’s album 21.',
'Rolling in the Deep|Someone Like You','Set Fire to the Rain|Rumour Has It/Rumor Has It','Turning Tables|Don’t You Remember|Lovesong','He Won’t Go|Take It All|I’ll Be Waiting|One and Only'],
['Culture','Name an ABBA song on the original 1992 album Gold.',
'Dancing Queen|Mamma Mia|Waterloo','SOS|Gimme Gimme Gimme/Gimme Gimme Gimme A Man After Midnight|Money Money Money|The Winner Takes It All|Super Trouper|Take a Chance on Me',
'Fernando|Chiquitita|Voulez-Vous|Knowing Me Knowing You|Does Your Mother Know|Lay All Your Love on Me',
'One of Us|I Have a Dream|The Name of the Game|Thank You for the Music'],
['Culture','Name an original studio album by One Direction.',
'Up All Night','Take Me Home','Midnight Memories|Four/4','Made in the AM'],
['History','Name a country with a permanent seat on the UN Security Council.',
'United States','United Kingdom|Russia','China','France'],
['Science & life','Name a planet in the solar system with rings.',
'Saturn','Jupiter','Uranus','Neptune'],
];

function makeDecks(countries){
  const commonNames=new Map(countries.map(c=>[c.name,c.aliases]));
  const extras={'United Kingdom':['Britain','Great Britain','UK','GB'],
    'United States':['The United States','US','USA','America'],'United Arab Emirates':['UAE'],
    'Türkiye':['Turkey'],'Netherlands':['Holland'],'South Korea':['Korea'],
    'Saint Lucia':['St Lucia'],'Saint Kitts and Nevis':['St Kitts and Nevis','St Kitts'],
    'Saint Vincent and the Grenadines':['St Vincent and the Grenadines','St Vincent'],
    'Antigua and Barbuda':['Antigua'],'Trinidad and Tobago':['Trinidad'],
    'Bosnia and Herzegovina':['Bosnia'],'São Tomé and Príncipe':['Sao Tome'],
    'Ivory Coast':['Côte d’Ivoire'],'Czechia':['Czech Republic'],'Russia':['Russian Federation']};
  return worldQuiz.map(([topic,title,...bands])=>{
    const words=bands.flatMap((band,tier)=>band.split('|').map(entry=>{
      const [names,note]=entry.split('~');
      const [name,...alts]=names.split('/');
      const aliases=[...alts,...(commonNames.get(name)||[]),...(extras[name]||[])];
      for(const value of [name,...alts]){
        if(/^The /i.test(value))aliases.push(value.slice(4));
        else aliases.push('The '+value);
        if(title.includes('Harry Potter'))aliases.push('Harry Potter and the '+value.replace(/^The /,''));
        if(value.includes('metres'))aliases.push(value.replace('metres','meters'));
      }
      return {name,aliases,tier,note};
    }));
    return {topic,title,words};
  });
}

// Draw from the largest remaining subject while avoiding back-to-back repeats.
// Shuffle first so the order within each subject changes on every playthrough.
function shuffledQuiz(decks,last){
  const pools=new Map();
  for(const d of decks){
    if(!pools.has(d.topic))pools.set(d.topic,[]);
    pools.get(d.topic).push(d);
  }
  const sequence=[];
  let previous=last?.topic;
  while(sequence.length<decks.length){
    const all=[...pools.keys()].filter(key=>pools.get(key).length);
    const options=all.length>1?all.filter(key=>key!==previous):all;
    let chosen=options[Math.floor(Math.random()*options.length)];
    const left=decks.length-sequence.length;
    for(const key of options)if(pools.get(key).length>=left/2)chosen=key;
    const pool=pools.get(chosen);
    let candidates=pool;
    if(!sequence.length){
      const openers=decks.filter(d=>d!==last&&d.topic!==previous&&
        /borders Brazil|Summer Olympics|Equator crosses|landlocked|Best Picture|hosted the men’s football|Pixar film|walked on the Moon|New Seven Wonders|capital of an EU/.test(d.title));
      if(openers.length)candidates=openers;
    }
    const draw=candidates[Math.floor(Math.random()*candidates.length)];
    previous=draw.topic;
    const source=pools.get(previous);
    source.splice(source.indexOf(draw),1);
    sequence.push(draw);
  }
  return sequence.reverse();
}

if(typeof module !== 'undefined') module.exports={makeDecks,shuffledQuiz};
