var skillNames = { math: 'Matte', reading: 'Läsning', logic: 'Logik' };
var levelSamples = {
  math: [
    'Tal till 10 · 7 − 3',
    'Tal till 20 · 8 + 9',
    'Saknade tal · 8 + ? = 17',
    'Tal till 100 och gånger · 47 + 38',
    'Två steg · 45 − 18 + 9',
  ],
  reading: [
    'Hitta fakta · Vad har Mira i väskan?',
    'Förstå fakta · Varför behöver bin blommor?',
    'Händelser · Vad hände före resan?',
    'Dra slutsatser · Varför tog hon stövlar?',
  ],
  logic: [
    'Mönster · röd, blå, röd, …',
    'Talserier · 2, 4, 6, …',
    'Flera regler · 2, 4, 8, 16, …',
    'Ledtrådar · Leo kom före Sam. Mira kom sist. Vem kom tvåa?',
  ],
};

function makeAdvancedSums(level) {
  const problems = [];
  for (let left = 21; left <= 89; left += 1) {
    for (let right = 12; right <= 49; right += 1) {
      const add = left + right <= 100 && left % 10 + right % 10 >= 10;
      const subtract = left > right && left % 10 < right % 10;
      if (!add && !subtract) continue;
      const operator = add && (!subtract || (left + right) % 2 === 1) ? '+' : '-';
      const result = operator === '+' ? left + right : left - right;
      const id = 'math-' + level + '-' + left + operator + right;
      if (level === 5) {
        const extra = 1 + (left + right) % 9;
        const second = operator === '+' ? '-' : '+';
        problems.push({
          id, level, left, operator, right, second, extra,
          answer: second === '+' ? result + extra : result - extra,
          prompt: 'Räkna i två steg:',
        });
      } else if (operator === '+' && right % 3 === 0) {
        problems.push({ id, level, left, operator, right: '?', target: result, answer: right, prompt: 'Vilket tal saknas?' });
      } else {
        problems.push({ id, level, left, operator, right, answer: result });
      }
    }
  }
  return problems;
}

function mathHint(problem) {
  if (problem.operator === '×') {
    return problem.target
      ? 'Räkna i steg om ' + problem.right + ' tills du når ' + problem.target + '. Hur många steg tog du?'
      : 'Lägg ihop ' + problem.right + ' med sig självt ' + problem.left + ' gånger.';
  }
  if (problem.target) {
    const known = problem.left === '?' ? problem.right : problem.left;
    return 'Räkna från ' + known + ' upp till ' + problem.target + '. Hur många steg är det?';
  }
  const tens = Math.floor(problem.right / 10) * 10;
  if (problem.second) {
    return 'Börja med ' + problem.left + ' ' + problem.operator + ' ' + problem.right + '. Ta sedan ' + problem.second + ' ' + problem.extra + '.';
  }
  if (tens && problem.right > tens) {
    return 'Börja med ' + problem.left + ' ' + problem.operator + ' ' + tens + '. Gör sedan samma sak med entalen.';
  }
  const action = problem.operator === '+' ? 'Gå framåt' : 'Gå bakåt';
  return 'Börja på ' + problem.left + '. ' + action + ' ' + problem.right + ' steg på tallinjen.';
}

function makeClueProblems() {
  const names = ['Leo', 'Sam', 'Mira', 'Liv', 'Omar', 'Elli'];
  const problems = [];
  for (let i = 0; i < names.length; i += 1) {
    const first = names[i];
    const middle = names[(i + 1) % names.length];
    const last = names[(i + 3) % names.length];
    const options = [first, middle, last];
    problems.push({
      id: 'logic-4-race-' + i, title: 'Målgången', kind: 'clues',
      prompt: 'Vem kom tvåa?', items: [last + ' kom efter ' + middle + '.', first + ' kom före ' + middle + '.'],
      options, answer: middle, hint: 'Vem har någon både framför sig och bakom sig?',
    });
    problems.push({
      id: 'logic-4-stones-' + i, title: 'Skattjakten', kind: 'clues',
      prompt: 'Vem har flest stenar?', items: [middle + ' har färre än ' + first + '.', last + ' har färre än ' + middle + '.'],
      options, answer: first, hint: 'Stryk den som har färre stenar i varje ledtråd.',
    });
  }
  return problems;
}

function extraPassages() {
  const stories = [
    ['bron', 'Bron var avstängd till klockan tio. När Ali kom fram var klockan kvart i tio. Han satte sig på en sten med sin matsäck.', 'Varför satte sig Ali?', 'Han väntade på att bron skulle öppna.', 'Han hade redan gått över bron.', 'Han väntade på att bron skulle stänga.', 'Jämför klockslaget med öppningstiden.'],
    ['spar', 'Nora och Ivar gick till stugan i snön. På vägen tillbaka följde de sina spår. Halvvägs fick de ta fram kartan. Det hade snöat hela tiden.', 'Varför behövde de kartan?', 'Nysnön hade täckt spåren.', 'De ville hitta till stugan för första gången.', 'De hade glömt kartan i stugan.', 'Vad händer med gamla fotspår när ny snö faller?'],
    ['lampa', 'På morgonen glömde Kim att släcka ficklampan. När det blev mörkt lyste den svagt. Efter att Kim bytt batterier lyste den starkt igen.', 'Vad förklarar det svaga ljuset bäst?', 'Batterierna hade nästan tagit slut.', 'Det var för mörkt för lampan.', 'Kim hade glömt att tända lampan på morgonen.', 'Vad ändrade Kim för att få starkare ljus?'],
    ['brygga', 'På skylten stod det att båten bara stannar om någon hissar flaggan. Ella sprang ut på bryggan. Båten fortsatte förbi och flaggan låg kvar i lådan.', 'Vad hade Ella missat?', 'Hon behövde hissa flaggan.', 'Hon behövde lägga flaggan i lådan.', 'Hon skulle vänta på stranden.', 'Läs skylten och fundera på var flaggan låg.'],
    ['lopp', 'Alva var först i loppet när hon såg att Nils hade ramlat. Hon stannade och hjälpte honom upp. Flera andra sprang förbi innan de fortsatte tillsammans.', 'Vad verkade viktigast för Alva just då?', 'Att hjälpa en kompis.', 'Att komma först i mål.', 'Att springa om Nils.', 'Varför lät hon de andra springa förbi?'],
    ['karta', 'På kartan var den korta vägen markerad med en bro. Vid bron låg plankorna i vattnet. Loke suckade och tog stigen runt sjön.', 'Varför valde Loke den långa vägen?', 'Det gick inte att gå över bron.', 'Han hade redan gått runt sjön.', 'Kartan visade bara en väg.', 'Var fanns plankorna som han behövde gå på?'],
  ];
  return stories.map(([id, passage, question, correct, other, last, hint]) => ({
    id: 'reading-4-story-' + id, passage, question, options: [correct, other, last], answer: 0, hint,
  }));
}
