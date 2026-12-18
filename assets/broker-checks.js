// Module 3, lesson 5. Each answer is the student's own check, never a broker rating.
export const topics = [
  {
    title: ["Άδεια και προστασία", "Licence and protection"],
    tip: ["Ψάξε την επωνυμία της σύμβασης στο μητρώο της εποπτικής αρχής.", "Look up the company named in your contract on the regulator’s register."],
    items: [
      ["licence", "Ισχύει η άδεια για τις υπηρεσίες που θέλεις;", "Does the licence cover the services you need?", "Έλεγξε την άδεια στο επίσημο μητρώο.", "Verify the licence on the official register."],
      ["cover", "Ξέρεις τι αποζημίωση δικαιούσαι αν κλείσει η εταιρεία;", "Do you know what compensation you could get if the firm fails?", "Ζήτησε τους όρους και το όριο αποζημίωσης.", "Ask about compensation limits and exclusions."]
    ]
  },
  {
    title: ["Πρόσβαση στο ΧΑ", "ATHEX access"],
    tip: ["Δες την προεπισκόπηση μιας εντολής χωρίς να την υποβάλεις.", "Preview an order without placing it."],
    items: [
      ["shares", "Αγοράζεις την ίδια τη μετοχή και όχι CFD;", "Are you buying the share itself rather than a CFD?", "Έλεγξε αν γίνεσαι μέτοχος.", "Check whether you actually own the shares."],
      ["market", "Μπορείς να αγοράσεις και να πουλήσεις τις μετοχές που θέλεις στο ΧΑ;", "Can you trade the stocks you want on ATHEX?", "Ζήτησε τη λίστα διαθέσιμων μετοχών του ΧΑ.", "Ask which ATHEX stocks you can trade."]
    ]
  },
  {
    title: ["Φύλαξη μετοχών", "Custody"],
    tip: ["Ψάξε τη λέξη «θεματοφύλακας» στη σύμβασή σου.", "Look for “custodian” in your agreement."],
    items: [
      ["custody", "Ξέρεις ποιος φυλάσσει τις μετοχές σου χωριστά από τα περιουσιακά στοιχεία του broker;", "Do you know who holds your shares separately from the broker’s assets?", "Ζήτησε γραπτώς ποιος φυλάσσει τις μετοχές σου και πώς τις διαχωρίζει.", "Ask who holds your shares and how they keep them separate."],
      ["transfer", "Σε συμφέρει να μεταφέρεις τις μετοχές σου σε άλλον broker;", "Can you transfer shares out at a reasonable cost?", "Ρώτησε πόσο κοστίζει η μεταφορά ανά τίτλο.", "Ask what a transfer costs per holding."]
    ]
  },
  {
    title: ["Προμήθειες", "Fees"],
    tip: ["Δοκίμασε την ίδια συναλλαγή και στους δύο. Έλεγξε τις τιμές στο τιμολόγιό σου.", "Try the same trade with both brokers. Check the rates against your fee schedule."],
    items: [
      ["commission", "Σε συμφέρει η συναλλαγή με την ελάχιστη προμήθεια;", "Is the trade still worth it after minimum fees?", "Δοκίμασε το μικρότερο ποσό που σκέφτεσαι να επενδύσεις.", "Try the smallest trade you expect to make."],
      ["extras", "Έλεγξες τις χρεώσεις για φύλαξη, αδράνεια και τιμές αγοράς;", "Have you checked custody, inactivity and market data fees?", "Έλεγξε ποια πάγια πληρώνεις ακόμη κι αν δεν κάνεις συναλλαγές.", "Check what you pay even when you don’t trade."]
    ]
  },
  {
    title: ["Τύποι εντολών", "Order types"],
    tip: ["Δες ποιες εντολές δέχεται ο broker ειδικά για το ΧΑ.", "Check which orders the broker accepts on ATHEX."],
    items: [
      ["limit", "Μπορείς να δώσεις εντολές market και limit;", "Can you place market and limit orders?", "Έλεγξε πώς ορίζεις τιμή αγοράς ή πώλησης.", "Check how to set a buy or sell price."],
      ["stop", "Έχεις τις εντολές εξόδου που χρειάζεσαι, όπως stop ή stop-limit;", "Can you use the exits you need, like stop or stop-limit orders?", "Ρώτησε πότε μπορεί να μην εκτελεστεί μια εντολή.", "Ask when an order might go unfilled."]
    ]
  },
  {
    title: ["Πλατφόρμα και API", "Platform and API"],
    tip: ["Δοκίμασε την πλατφόρμα σε δοκιμαστικό λογαριασμό.", "Try a demo account first."],
    items: [
      ["platform", "Μπορείς εύκολα να αλλάξεις ή να ακυρώσεις μια εντολή;", "Can you easily edit or cancel an order?", "Δες τι κάνεις αν πέσει η πλατφόρμα.", "Check what to do if the platform goes down."],
      ["data", "Έχεις τα δεδομένα που χρειάζεσαι και API αν το χρησιμοποιείς;", "Can you get the data you need and API access if you use it?", "Έλεγξε καθυστερήσεις τιμών και περιορισμούς του API.", "Check for delayed quotes and API limits."]
    ]
  },
  {
    title: ["Καταθέσεις και αναλήψεις", "Deposits and withdrawals"],
    tip: ["Έλεγξε τι πληρώνεις και πόσο περιμένεις για κάθε μεταφορά.", "Check the fees and timing in both directions."],
    items: [
      ["deposit", "Επιβεβαίωσες σε ποιον λογαριασμό στέλνεις τα χρήματα;", "Have you verified the account you’re sending money to?", "Επιβεβαίωσε τον δικαιούχο από επίσημο κανάλι του broker.", "Confirm the recipient through the broker’s official contact details."],
      ["withdrawal", "Σε καλύπτουν το κόστος και ο χρόνος ανάληψης;", "Are the withdrawal fees and wait time acceptable?", "Ζήτησε γραπτώς τα όρια, το κόστος και τον χρόνο ανάληψης.", "Ask for withdrawal limits, fees and timing in writing."]
    ]
  }
];

export const checks = topics.flatMap(topic => topic.items);
const priority = new Set(['licence','shares','custody','deposit','withdrawal']);
export function assess(answers) {
  const confirmed = checks.filter(([key]) => answers[key] === 'yes').length;
  const answered = checks.filter(([key]) => ['yes','no','unsure'].includes(answers[key])).length;
  const gaps = checks.filter(([key]) => answers[key] !== 'yes');
  // A known gap takes priority over an unanswered check.
  const rank = key => ({no:0,unsure:1}[answers[key]] ?? 2);
  const important = gaps.filter(([key]) => priority.has(key)).sort(([a],[b])=>rank(a)-rank(b));
  return {confirmed, answered, gaps, important};
}
