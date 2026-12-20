(()=>{
 const captions=[
 [0, "Anestis has invested his own money on the Athens Stock Exchange for over 20 years.", "Ο Ανέστης επενδύει δικά του χρήματα στο Χρηματιστήριο Αθηνών εδώ και πάνω από 20 χρόνια."],
 [8, "In 2007, he had open positions when the market turned. His mistakes cost him real money.", "Το 2007 είχε ανοιχτές θέσεις όταν γύρισε η αγορά. Τα λάθη του κόστισαν πραγματικά χρήματα."],
 [16, "Now, before he invests, he asks how much he stands to lose if he’s wrong.", "Πριν επενδύσει, εξετάζει πόσα χρήματα κινδυνεύει να χάσει αν έχει κάνει λάθος."],
 [24, "Twenty years ago I took my first steps in the Greek stock market.", "Πριν από 20 χρόνια έκανα τα πρώτα μου βήματα στο ελληνικό χρηματιστήριο."],
 [28, "I’ve lost money. I’ve made mistakes.", "Έχω χάσει χρήματα, έχω κάνει λάθη."],
 [31, "I’ve fallen into traps I can now spot from miles away.", "Έχω πέσει σε παγίδες που σήμερα μπορώ να δω από χιλιόμετρα μακριά."],
 [35, "Now I’m here to share those lessons with you in just a few hours.", "Και τώρα είμαι εδώ για να σου δώσω όλα αυτά τα μαθήματα"],
 [39.5, "It took me two decades to learn them.", "που μου πήραν δύο δεκαετίες για να μάθω, μέσα σε λίγες ώρες."],
 [43, "Many think the Greek stock market is dead or only for the big players.", "Πολλοί νομίζουν ότι το ελληνικό χρηματιστήριο είναι νεκρό ή ότι είναι μόνο για μεγάλους παίκτες."],
 [49, "That’s simply not true.", "Αυτό σε καμία περίπτωση δεν είναι αλήθεια."],
 [52, "The problem is nobody teaches us how to approach the stock market strategically.", "Το πρόβλημα είναι ότι κανείς δεν μας μαθαίνει πώς να αξιοποιήσουμε στρατηγικά το χρηματιστήριο."],
 [58, "Here in Greece, we lack financial education.", "Είναι γεγονός ότι στην Ελλάδα δεν έχουμε χρηματοοικονομική παιδεία."],
 [62, "Nobody teaches you how to earn dividend income", "Κανείς δεν σου μαθαίνει πώς να δημιουργήσεις εισόδημα από μερίσματα"],
 [66, "or how to pick Greek stocks that pay you each month.", "ή πώς να επιλέξεις ελληνικές μετοχές που πληρώνουν κάθε μήνα."],
 [70, "We end up missing an opportunity right on our doorstep.", "Και τελικά μένουμε εκτός από μια ευκαιρία η οποία είναι δίπλα μας."],
 [75, "That’s why I created this course.", "Γι’ αυτό τον λόγο έφτιαξα αυτό το course."],
 [77, "It’s a complete system that shows you how to work towards €10,000 a month from scratch.", "Ένα πλήρες σύστημα που σου δείχνει πώς μπορείς να πας από το μηδέν στα 10.000 ευρώ τον μήνα."],
 [85, "Yes, you heard that right. On the Greek stock market.", "Ναι, καλά άκουσες. Με το ελληνικό χρηματιστήριο."],
 [88, "The key is knowing how to go about it.", "Σίγουρα δεν θέλει κόπο, θέλει τρόπο."],
 [92, "You’ll learn step by step, with practical examples and very little theory.", "Θα μάθεις βήμα βήμα, πρακτικά, χωρίς πολλές θεωρίες,"],
 [96, "How to choose stocks that pay and how to protect your capital.", "πώς να επιλέγεις μετοχές που πληρώνουν, πώς να προστατεύεις το κεφάλαιό σου"],
 [101, "And how to build three sources of income.", "και πώς να δημιουργείς τριπλό εισόδημα."],
 [104, "Dividends, capital gains and trading.", "Μερίσματα, κεφαλαιακά κέρδη και trading."],
 [107, "Even if you have no experience.", "Ακόμα κι αν δεν έχεις εμπειρία."],
 [109, "You don’t need any experience.", "Δεν χρειάζεται να έχεις εμπειρία."],
 [111, "I know what you might be thinking.", "Ξέρω τι μπορεί να σκέφτεσαι."],
 [113, "“I know nothing about stocks.”", "«Δεν ξέρω τίποτα από μετοχές εγώ.»"],
 [116, "“I don’t have time. What if I lose money?”", "«Δεν έχω χρόνο. Κι αν χάσω χρήματα;»"],
 [119, "I promise I’ve had all those thoughts too.", "Σου υπόσχομαι ότι όλα αυτά πέρασαν και από το δικό μου μυαλό."],
 [122, "One thing you’ll need on this journey is patience.", "Όμως το μόνο που χρειάζεται να έχεις σε αυτή την πορεία σου είναι υπομονή."],
 [127, "That’s why we start with the basics", "Και γι’ αυτό το πρόγραμμα ξεκινάει από τα βασικά"],
 [129, "and build up to the level you’re comfortable with.", "και φτάνει μέχρι το επίπεδο που νιώθεις άνετα."],
 [133, "Again, this isn’t gambling.", "Ξαναλέω, δεν είναι τζόγος."],
 [134, "I’m offering you something that took me two decades to master.", "Εγώ σου προσφέρω κάτι που μου πήρε δύο δεκαετίες να κατακτήσω."],
 [138, "You can learn it in a matter of hours.", "Εσύ μπορείς να το πάρεις σε μερικές ώρες."],
 [141, "All you have to do is take the first step.", "Το μόνο που χρειάζεται είναι να κάνεις το πρώτο βήμα."],
 [144, "Click the button, join the course and grab some paper.", "Πάτα το κουμπί, μπες στο course, πάρε χαρτί"],
 [147, "Take notes and we’ll go step by step together", "και έλα να σημειώσεις και να πάμε μαζί βήμα βήμα"],
 [150, "towards your goal of €10,000 a month.", "την πορεία σου προς τις δέκα χιλιάδες ευρώ τον μήνα."],
 [153, "I’ll see you inside.", "Σε περιμένω μέσα."],
 [154, "Pick a company you know. Write down its share price and why you’d buy. Practise on paper, without risking money.", "Διάλεξε μια εταιρεία. Γράψε την τιμή της μετοχής και γιατί θα την αγόραζες. Δοκίμασε μόνο στο χαρτί."],
 [162, "What would change your mind? Write it down, then check your notes in a week. What changed?", "Τι θα σε έκανε να αλλάξεις γνώμη; Σε μία εβδομάδα ξαναδιάβασε τις σημειώσεις σου. Τι άλλαξε;"],
 [170, "How does the company make money? What’s it worth? What would make you change your mind?", "Πώς βγάζει χρήματα η εταιρεία; Πόσο αξίζει; Τι θα σε έκανε να αλλάξεις γνώμη;"],
 [178, "Anestis shows you the process. Write your own rules and test them on paper first. Returns are never guaranteed.", "Ο Ανέστης δείχνει τη διαδικασία. Γράψε τους κανόνες σου και δοκίμασε πρώτα στο χαρτί. Καμία απόδοση δεν είναι εγγυημένη."]
 ];
 for(const video of document.querySelectorAll('.cinema:not(.vault-player) video')){
  const english=video.closest('.lang').lang==='en';
  const line=document.createElement('p');
  line.className='subtitle';
  video.after(line);
  const track=video.addTextTrack('subtitles',english?'English':'Ελληνικά',english?'en':'el');
  if(window.VTTCue)captions.forEach(([start,text,greek],i)=>track.addCue(new VTTCue(start,captions[i+1]?.[0]||186,english?text:greek)));
  function sync(){
   const cue=captions.findLast(c=>c[0]<=video.currentTime);
   const text=track.mode==='showing'?'':cue?.[english?1:2]||'';
   if(line.textContent!==text)line.textContent=text;
  }
  video.addEventListener('timeupdate',sync);
  video.textTracks.addEventListener('change',sync);
  document.addEventListener('fullscreenchange',()=>{
    track.mode=document.fullscreenElement===video?'showing':'disabled';
    sync();
  });
  sync();
 }
})();
