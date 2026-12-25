// Answer first, then a prompt. Only prompts are sent during play.
export const bank = {
  Cricket: `India|Which country won the 2011 men's Cricket World Cup?
Kohli|What is the surname of the Indian batter nicknamed King Virat?
Tendulkar|What is the surname of Sachin, the Little Master?
Six|How many runs for hitting a legal delivery over the boundary on the full?
Duck|What bird means a batter's score of zero?
Yorker|What delivery pitches at the batter's feet?
Australia|Which country plays England in the Ashes?
Over|What do we call a set of six legal deliveries?
Hat-trick|What is taking three wickets on three consecutive deliveries called?
Wicketkeeper|Which fielder wears large gloves behind the stumps?
Dhoni|What is the surname of India's 2011 World Cup winning captain?
Mumbai|Which city is home to Wankhede Stadium?
Chennai|Which city gives the Super Kings their IPL name?
Umpire|Who signals a six by raising both arms?
Eden Gardens|Which famous Kolkata cricket ground has a garden in its name?
Bails|What rests on top of the three stumps?
Eleven|How many players make up a standard cricket side? Spell it out.
Pakistan|Which country won the 1992 men's Cricket World Cup?
Lords|Which London cricket ground is known as the Home of Cricket?
Powerplay|What is the field-restriction phase at the start of an ODI called?
Four|How many runs for a shot that rolls to the boundary? Spell it out.
Stumps|What are the three vertical wooden posts called?
Maiden|What kind of over concedes no runs charged to the bowler?
Rajasthan|Which Indian state gives the IPL Royals their name?
New Zealand|Which country's men's team is called the Black Caps?
Third|Which numbered umpire usually reviews video replays? Spell it out.
Wide|Which extra is signalled by stretching both arms horizontally?
Leg|In LBW, what does the L stand for?
Bouncer|Which short-pitched ball rises towards the batter's head?
Knight|What is the word between Kolkata and Riders in the IPL team name?`,
  "Telugu movies": `Pushpa|Which Allu Arjun film has the subtitle The Rise?
Rajamouli|Complete the screen name of the RRR director, S. S. ___.
Prabhas|Who played Amarendra Baahubali? Use his single-word screen name.
Naatu Naatu|Which song from RRR won the Oscar for Best Original Song?
Eega|In which Telugu film does the hero return as a housefly?
Mahesh Babu|Which actor plays the lead in Pokiri? Use his first name.
Arjun Reddy|Which film stars Vijay Deverakonda as a surgeon named Arjun?
Jersey|In which 2019 Telugu cricket drama does Nani play Arjun?
Bhallaladeva|Which character does Rana Daggubati play in Baahubali?
Devasena|Which princess does Anushka Shetty play in Baahubali?
Kattappa|Who is the loyal swordsman played by Sathyaraj in Baahubali?
Ram Charan|Who plays Alluri Sitarama Raju in RRR? Use his screen name.
Sita Ramam|Which romantic drama pairs Lieutenant Ram with Sita Mahalakshmi?
Geetha Govindam|Which film pairs Vijay Govind with Geetha, played by Rashmika?
Nani|Which actor plays the lead in Dasara? Use his screen name.
Allu Arjun|Who plays Pushpa Raj? Start with the family name.
Magadheera|Which Ram Charan film features the warrior Kala Bhairava?
Vijay Deverakonda|Who plays the lead in Arjun Reddy? Use his first name.
Fidaa|Which film features Sai Pallavi as Bhanumathi from Telangana?
Rangasthalam|Which village drama features Ram Charan as Chitti Babu?
Kalki|What is the first word of the Prabhas sci-fi film set in 2898 AD?
Hanu-Man|Which 2024 superhero film stars Teja Sajja as Hanumanthu?
Salaar|Which Prabhas film has the subtitle Part 1 – Ceasefire?
Anushka Shetty|Who played the title role in Arundhati? Use her first name.
Baahubali|Which film series features the kingdom of Mahishmati?
Srivalli|What is the name of Rashmika's character in Pushpa?
Chiranjeevi|Which Telugu star, known as Megastar, played the lead in Indra?
Dulquer Salmaan|Who plays Lieutenant Ram in Sita Ramam? Use his first name.
Kajal Aggarwal|Who plays the princess in Magadheera? Use her first name.
Tiger|What animal does Bheem capture in the forest in RRR?`,
  "General knowledge": `Mars|Which planet is called the Red Planet?
Pacific|Which ocean is the largest?
Tokyo|What is the capital of Japan?
Oxygen|What gas do humans need for aerobic respiration?
Saturn|Which planet is famous for its bright ring system?
Canberra|What is the capital of Australia?
Equator|Which imaginary line divides Earth into northern and southern halves?
Venus|Which planet is the hottest in our solar system?
Agra|In which Indian city is the Taj Mahal?
Brazil|Which country is the largest in South America by area?
Diamond|What is the hardest natural mineral?
Hydrogen|Which element has atomic number one?
Jupiter|What is the largest planet in our solar system?
Kathmandu|What is the capital of Nepal?
London|Which city is home to Big Ben?
Nile|Which major river flows through Cairo?
Photosynthesis|What process lets plants use sunlight to make sugars?
Qatar|Which country hosted the 2022 men's FIFA World Cup?
Rupee|What is the currency of India?
United Nations|What does UN stand for?
Water|What is the common name of H₂O?
Xylophone|Which instrument has wooden bars struck with mallets and starts with X?
Yen|What is the currency of Japan?
Zebra|Which African relative of the horse has black and white stripes?
France|Which country is home to the Eiffel Tower?
Gravity|Which force holds planets in orbit around the Sun?
Italy|Which country has Rome as its capital?
Hyderabad|What is the capital of Telangana?
Asia|Which continent is largest by land area?
Eight|How many legs does a spider have? Spell it out.`,
};
export function shuffle(items) {
  const a = [...items];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function deck(topic, count, custom) {
  let rows =
    topic === "Custom"
      ? String(custom || "")
          .trim()
          .split(/\r?\n/)
      : Object.entries(bank)
          .filter(([k]) => k === topic || topic === "Mixed")
          .flatMap(([, v]) => v.split("\n"));
  const seen = new Set();
  const out = rows
    .map((r) => r.split("|").map((s) => s.trim()))
    .filter(([a, q]) => {
      if (
        !/^[a-z]/i.test(a) ||
        !q ||
        q.length > 150 ||
        a.length > 48 ||
        seen.has(q.toLowerCase())
      )
        return false;
      seen.add(q.toLowerCase());
      return true;
    });
  if (out.length < count)
    throw Error(
      "Supply " + count + " different lines in Answer | Question format.",
    );
  return shuffle(out).slice(0, count);
}
