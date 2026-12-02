/* Status 27 — the control strip: what a person can deliberately set in an interaction.
   Source: Dr. Patel's "Elements of archetype adoption" template, extended. Review doc: "Status 27 — Control strip (draft for back-check)".
   src: "yours" = from the template as written · "reworded" = his element, settings or wording supplied · "draft" = proposed, awaiting his back-check.
   check: "words" = the grader can verify it from what was typed or said · "tempo" = measured from a spoken recording · absent = self-report only.
   audit: true = not a setting anyone chooses; recorded in the log only.
   Each setting: [id, label, what it tends to signal]. Where there is a natural order it runs from most claiming to most conceding. */
window.S27_STRIP = {
  clusters: [
    { id: "verbal", name: "Words", line: "What you say and how you build the sentence. The one cluster the app can check for you.", elements: [
      { id: "elicit", name: "Getting information", src: "yours", check: "words", sets: [
        ["direct", "Direct", "\"Tell me about what happened.\" You call for the answer."],
        ["ask", "Ask", "\"What happened?\" You leave them room to answer or not."]] },
      { id: "length", name: "Length", src: "yours", check: "words", sets: [
        ["succinct", "Succinct", "A short line carries an instruction, and still lands when they are worked up."],
        ["verbose", "Verbose", "A long line carries feeling and seeds ideas; the instruction stays implicit."]] },
      { id: "interrupt", name: "Interruption", src: "reworded", sets: [
        ["cut", "I cut in", "You take the floor when you decide to."],
        ["keep", "I keep the floor", "When they cut in, you finish your sentence."],
        ["yield", "I yield", "When they cut in, you stop and let them have it."]] },
      { id: "framing", name: "Framing a negative", src: "yours", check: "words", sets: [
        ["posneg", "Positive negative", "\"You're not feeling very good.\" Softer; leaves them room to disagree."],
        ["negpos", "Negative positive", "\"You feel bad.\" Names it and commits to it."]] },
      { id: "justify", name: "Justification", src: "draft", check: "words", sets: [
        ["none", "No reason", "You assume you do not owe one."],
        ["one", "One reason", "You give the reason once and stop."],
        ["many", "Several reasons", "You are asking to be believed."]] },
      { id: "action", name: "Asking for action", src: "draft", check: "words", sets: [
        ["directive", "Directive", "\"Send it by Friday.\""],
        ["request", "Request", "\"Could you send it by Friday?\""],
        ["hint", "Hint", "\"It would help to have it soon.\""]] },
      { id: "hedge", name: "Hedging", src: "draft", check: "words", sets: [
        ["none", "None", "The claim stands at full height."],
        ["some", "Some", "One softener where it is warranted."],
        ["heavy", "Heavy", "\"Maybe\", \"sort of\", \"I might be wrong\": the claim is lowered before anyone challenges it."]] },
      { id: "pronoun", name: "Pronoun", src: "draft", check: "words", sets: [
        ["i", "I", "You own it."],
        ["we", "We", "You share it."],
        ["you", "You", "You put it on them."]] },
      { id: "topic", name: "Topic", src: "draft", sets: [
        ["set", "I set it", "You steer what gets talked about."],
        ["follow", "I follow theirs", "You let them steer."]] },
      { id: "credit", name: "Credit", src: "draft", check: "words", sets: [
        ["take", "I take it", "It raises you."],
        ["share", "Shared", "It keeps you level."],
        ["give", "I give it", "It raises them; the skill is that it costs you nothing."]] },
      { id: "apology", name: "Apology", src: "draft", check: "words", sets: [
        ["none", "None", "Nothing is conceded."],
        ["once", "Once", "It repairs and moves on."],
        ["repeat", "Repeated", "It lowers you and asks them to reassure you."]] },
      { id: "humor", name: "Humor", src: "draft", check: "words", sets: [
        ["them", "At them", "Teasing lowers them."],
        ["shared", "Shared", "It puts you on the same side."],
        ["self", "At myself", "It lowers you, by choice or by habit."]] }
    ] },
    { id: "voice", name: "Voice", line: "How it sounds, apart from the words. The app can time your pace when you speak a scenario; the rest you rate yourself.", elements: [
      { id: "volume", name: "Volume", src: "yours", sets: [
        ["loud", "Loud", "You take the room."],
        ["match", "Matched to theirs", "You meet them where they are."],
        ["soft", "Soft", "You make them lean in, or you give the room up."]] },
      { id: "root", name: "Root of voice", src: "reworded", sets: [
        ["head", "Head", "Higher and thinner. Reads as thinking, or anxious."],
        ["heart", "Heart", "Warm and mid-range. Reads as feeling."],
        ["stomach", "Stomach", "Low and grounded. Reads as settled, or immovable."]] },
      { id: "vtempo", name: "Pace", src: "yours", check: "tempo", sets: [
        ["slow", "Slow", "You expect to be listened to."],
        ["moderate", "Moderate", "Conversational."],
        ["fast", "Fast", "You are excited, or you expect to be cut off."]] },
      { id: "inflect", name: "End of the sentence", src: "yours", sets: [
        ["down", "Down", "The statement is closed."],
        ["flat", "Flat", "Neither closed nor offered."],
        ["up", "Up", "You are asking for agreement, even when it is not a question."]] },
      { id: "pause", name: "Pause", src: "draft", sets: [
        ["held", "Held", "You own the silence."],
        ["brief", "Brief", "A breath, then on."],
        ["none", "None", "You fill every gap; the silence is theirs."]] },
      { id: "range", name: "Range", src: "draft", sets: [
        ["flat", "Flat", "You withhold feeling."],
        ["varied", "Varied", "You carry feeling."]] }
    ] },
    { id: "face", name: "Face", line: "Eyes, expression and head. Self-rated: plan it before, check it after.", elements: [
      { id: "eyehold", name: "Eye contact: holding", src: "reworded", sets: [
        ["steady", "Steady", "You claim their attention."],
        ["match", "Matched to theirs", "You meet them."],
        ["brief", "Brief", "You defer, or avoid."]] },
      { id: "eyebreak", name: "Eye contact: who breaks", src: "draft", sets: [
        ["they", "They break first", "You outlast them."],
        ["together", "Together", "Neither claims it."],
        ["me", "I break first", "You concede the look."]] },
      { id: "eyeafter", name: "Eye contact: after the break", src: "draft", sets: [
        ["away", "Stay away", "You do not need their reaction."],
        ["return", "Return when ready", "You come back on your own time."],
        ["glance", "Glance straight back", "You are checking for approval."]] },
      { id: "expression", name: "Expression", src: "reworded", sets: [
        ["still", "Still", "You withhold."],
        ["mirror", "Mirrors theirs", "You join them."],
        ["animated", "Animated", "You give a lot away."]] },
      { id: "smile", name: "Smile", src: "draft", sets: [
        ["none", "None", "You withhold warmth."],
        ["response", "In response", "It is earned by something."],
        ["constant", "Constant", "It appeases."]] },
      { id: "head", name: "Head", src: "draft", sets: [
        ["still", "Still", "A still head while speaking claims."],
        ["nod", "Nodding", "You encourage them on."],
        ["tilt", "Tilted", "You invite, or soften."]] }
    ] },
    { id: "body", name: "Body", line: "Posture, movement and pace. Self-rated: plan it before, check it after.", elements: [
      { id: "posture", name: "Posture", src: "reworded", sets: [
        ["expanded", "Expanded", "You take up room."],
        ["neutral", "Neutral", "Neither."],
        ["contracted", "Contracted", "You fold in: conceding, or protecting."]] },
      { id: "lean", name: "Lean", src: "draft", sets: [
        ["toward", "Toward", "You press, or engage."],
        ["upright", "Upright", "You hold your place."],
        ["away", "Away", "You withdraw, or relax."]] },
      { id: "animation", name: "Gesture", src: "reworded", sets: [
        ["still", "Still", "Stillness claims."],
        ["moderate", "Moderate", "Movement with a purpose."],
        ["large", "Large", "You are selling, or pleading."]] },
      { id: "hands", name: "Hands", src: "draft", sets: [
        ["down", "Palms down", "Settles and closes."],
        ["open", "Open palms", "Offers."],
        ["hidden", "Hidden or clasped", "Protects."]] },
      { id: "btempo", name: "Pace of movement", src: "reworded", sets: [
        ["slow", "Slow", "You have time."],
        ["match", "Matched to theirs", "You move with them."],
        ["fast", "Fast", "You are under pressure, or eager."]] },
      { id: "mirroring", name: "Mirroring", src: "draft", sets: [
        ["lead", "They follow me", "Whoever is mirrored is leading."],
        ["followthem", "I follow them", "You let them lead."],
        ["none", "None", "No rapport is being traded."]] },
      { id: "touch", name: "Touch", src: "draft", sets: [
        ["initiate", "I initiate", "You claim. Often not available at all."],
        ["return", "I return it", "You accept theirs."],
        ["none", "None", "Kept out of it."]] },
      { id: "restless", name: "Restlessness", src: "reworded", audit: true, sets: [
        ["absent", "Absent", "Nothing leaked."],
        ["occasional", "Occasional", "Some fidgeting, self-touch or shifting."],
        ["frequent", "Frequent", "The tension showed, and undercut the rest."]] }
    ] },
    { id: "space", name: "Space", line: "Who owns the room, the furniture, the objects and the clock. Self-rated: plan it before, check it after.", elements: [
      { id: "territory", name: "Territory", src: "reworded", sets: [
        ["use", "Use without asking", "The space becomes yours."],
        ["askp", "Ask permission", "The space stays theirs."],
        ["wait", "Wait to be invited", "You are their guest."]] },
      { id: "distance", name: "Distance", src: "draft", sets: [
        ["close", "Close", "You press, or bond."],
        ["social", "Social", "Ordinary."],
        ["far", "Far", "You withhold, or defer."]] },
      { id: "height", name: "Height", src: "draft", sets: [
        ["above", "Above", "Standing over someone seated claims."],
        ["level", "Level", "Eye to eye."],
        ["below", "Below", "Lowering yourself concedes."]] },
      { id: "angle", name: "Angle", src: "draft", sets: [
        ["square", "Square-on", "Confronts, or gives full attention."],
        ["angled", "Angled", "Lowers the pressure."],
        ["side", "Side by side", "Allies you."]] },
      { id: "approach", name: "Approach", src: "draft", sets: [
        ["theycome", "They come to me", "You hold the ground."],
        ["between", "We meet between", "Shared ground."],
        ["igo", "I go to them", "You concede the ground."]] },
      { id: "objects", name: "Objects", src: "draft", sets: [
        ["theirs", "Handle theirs", "Touching their things claims."],
        ["mine", "Handle only mine", "Each keeps their own."],
        ["offer", "Offer mine", "You concede."]] },
      { id: "barrier", name: "Barrier", src: "draft", sets: [
        ["keep", "Keep something between us", "A desk or a laptop holds the distance."],
        ["open", "Open", "Removing it invites."]] },
      { id: "time", name: "Time", src: "draft", sets: [
        ["iset", "I set start and end", "Whoever ends the meeting owned it."],
        ["agreed", "Agreed", "Shared."],
        ["theyset", "They set", "Waiting concedes."]] }
    ] },
    { id: "react", name: "Reactivity", line: "How fast and how much you respond to what they do, across face, body and voice.", elements: [
      { id: "delay", name: "Delay", src: "reworded", sets: [
        ["delayed", "Delayed", "You are not being moved by them."],
        ["beat", "A beat", "Considered."],
        ["immediate", "Immediate", "They are moving you."]] },
      { id: "size", name: "Size", src: "reworded", sets: [
        ["small", "Small", "You withhold."],
        ["proportion", "In proportion", "You answer what happened."],
        ["large", "Large", "You hand them the controls."]] }
    ] }
  ],
  // recorded on every log entry, whatever the focus
  leak: [["none", "Nothing leaked"], ["face", "Face"], ["body", "Body"], ["voice", "Voice"], ["words", "Words"]],
  held: [["held", "Held it"], ["partly", "Partly"], ["dropped", "Dropped it"]],
  who: [["report", "Someone I manage"], ["peer", "A peer"], ["above", "Someone above me"], ["client", "A client or customer"], ["home", "Partner or family"], ["other", "Someone else"]],
  stakes: [["low", "Low"], ["medium", "Medium"], ["high", "High"]],
  theirs: [["claim", "Claimed status"], ["concede", "Conceded it"], ["match", "Matched me"], ["unsure", "Could not tell"]],
  // pace thresholds for a spoken scenario, words per minute
  pace: { slow: [0, 120], moderate: [120, 165], fast: [165, 999] },
  maxFocus: 3
};
