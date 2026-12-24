package cleanup

import "testing"

func TestCorrectionsWithRules(t *testing.T) {
	tests := []struct {
		name, in, want string
	}{
		// What the local model wrote for spoken sentences.
		{"maintainer's sentence", "Uh remind me to send the uh send the report on Friday before Breakfast? No, sorry, remove that. Before lunch.", "Remind me to send the report on Friday before lunch."},
		{"maintainer's sentence with commas", "Uh remind me to send the, uh, send the report on Friday before breakfast. No, sorry, remove that. Before lunch.", "Remind me to send the report on Friday before lunch."},
		{"maintainer's second sentence", "So that I don't have to pay for vocal. Sorry, not vocal. I don't have to pay for whisper flow.", "So that I don't have to pay for whisper flow."},
		{"number in a new sentence", "Let's meet at 3. No wait, 4 in the afternoon.", "Let's meet at 4 in the afternoon."},
		{"day in a question", "Can we move the call to Tuesday? No wait, Thursday.", "Can we move the call to Thursday?"},
		{"sentence said anew", "I think we should go with the blue one. Scratch that. Let's go with the red one.", "Let's go with the red one."},
		{"actually", "Send it to Sam on Monday, actually, Tuesday.", "Send it to Sam on Tuesday."},
		{"earlier sentences stay", "Hi Priya, thanks for the notes. We will ship on Friday. Actually, scratch that. We will ship on Monday, and I will send the invoice tomorrow.", "Hi Priya, thanks for the notes. We will ship on Monday, and I will send the invoice tomorrow."},
		{"a mistake", "The meeting is at 5. Sorry, that's a mistake. The meeting is at 6.", "The meeting is at 6."},
		{"I mean", "Please book a table for four, I mean, for five people.", "Please book a table for five people."},
		{"I mean a person", "I gave it to Sam, I mean to Priya.", "I gave it to Priya."},
		{"only the last part", "The end of the evening was that I got the address of the shop, or rather, of the studio.", "The end of the evening was that I got the address of the studio."},
		{"no without a comma", "Meet at six, no seven.", "Meet at seven."},
		{"make that", "We need two coffees, make that three.", "We need three coffees."},

		{"no punctuation", "can we move the call to tuesday no wait thursday", "Can we move the call to thursday"},
		{"at the end", "Let's meet on Monday. Actually, scratch that.", ""},
		{"at the end after another sentence", "Thanks for the call. Let's meet on Monday. Scratch that.", "Thanks for the call."},
		{"twice", "One idea is this. Another is that. Scratch that. Scratch that. Hello Sam.", "Hello Sam."},
		{"followed by thanks", "Let's meet on Monday. Scratch that. Thanks.", "Thanks."},
		{"at the start", "Scratch that. Hello Sam.", "Hello Sam."},
		{"inside a sentence", "Call me on Friday, scratch that, write to Sam.", "Write to Sam."},
		{"part of the day", "See you tomorrow morning, sorry, afternoon.", "See you tomorrow afternoon."},
		{"with pm", "Let's meet at 3 pm, no wait, 4 pm.", "Let's meet at 4 pm."},
		{"number before a noun", "I have 2, actually 3 kids.", "I have 3 kids."},
		{"name", "Send it to Sam, no wait, Priya.", "Send it to Priya."},
		{"capital goes", "Let's talk today. No wait, Tomorrow.", "Let's talk tomorrow."},
		{"two corrections", "Meet on Monday, no wait, Tuesday, at 3, sorry, 4.", "Meet on Tuesday, at 4."},

		{"no", "I'll be there on Tuesday, no, Wednesday.", "I'll be there on Wednesday."},
		{"wait no", "The budget is 500 dollars. Wait, no, 600 dollars.", "The budget is 600 dollars."},
		{"or rather", "I want to meet at noon, or rather, at one.", "I want to meet at one."},
		{"sorry after a pause", "I need the blue shirt. Sorry, the red shirt.", "I need the red shirt."},
		{"sorry after a question", "Can you send me the file by Monday? Sorry, by Tuesday.", "Can you send me the file by Tuesday?"},
		{"started over", "Ask Priya to review it, sorry, ask Sam to review it.", "Ask Sam to review it."},
		{"correction", "The launch is in March. Correction, in April.", "The launch is in April."},
		{"correction with the whole sentence", "The launch is in March. Correction, the launch is in April.", "The launch is in April."},
		{"I mean, started over", "Tell John, I mean, tell Sarah to call me.", "Tell Sarah to call me."},
		{"not that", "Remove the last line. Oops, sorry, not the last line. Remove the first line.", "Remove the first line."},

		// Meant literally.
		{"no", "She said no, he said yes.", "She said no, he said yes."},
		{"no more", "That's the plan, no more, no less.", "That's the plan, no more, no less."},
		{"wait", "Is it ready? No, wait for the build to finish.", "Is it ready? No, wait for the build to finish."},
		{"sorry with a new sentence", "Is it on Monday? Sorry, on Monday I'm away all day.", "Is it on Monday? Sorry, on Monday I'm away all day."},
		{"actually great", "I thought it was good, actually, it was great.", "I thought it was good, actually, it was great."},
		{"scratch that itch", "I want to scratch that itch.", "I want to scratch that itch."},
		{"scratch that itch in a new sentence", "Go on. Scratch that itch.", "Go on. Scratch that itch."},
		{"delete that file", "Sorry, delete that file.", "Sorry, delete that file."},
		{"delete that without a hesitation", "Line 3 is wrong. Delete that.", "Line 3 is wrong. Delete that."},
		{"told to delete it", "I told him to delete that.", "I told him to delete that."},
		{"no wait time", "There is no wait time on Monday.", "There is no wait time on Monday."},
		{"an answer", "Is that fine? No, sorry, that is not fine.", "Is that fine? No, sorry, that is not fine."},
		{"an answer with a day", "Can you do Friday? No, sorry, I'm away.", "Can you do Friday? No, sorry, I'm away."},
		{"an apology", "Sorry, I'm late. No, I don't mind.", "Sorry, I'm late. No, I don't mind."},
		{"sorry inside", "I'm sorry about Monday, Tuesday works.", "I'm sorry about Monday, Tuesday works."},
		{"another thought", "Let's meet on Tuesday. No wait, Thursday works better.", "Let's meet on Tuesday. No wait, Thursday works better."},
		{"actually", "I actually like it, actually.", "I actually like it, actually."},
		{"that's wrong", "The invoice says 500. Sorry, that's wrong. It should be less.", "The invoice says 500. Sorry, that's wrong. It should be less."},
		{"an explanation", "Was it the server? I mean, the server was down.", "Was it the server? I mean, the server was down."},
		{"a year", "It was in 2020, actually 5 people came.", "It was in 2020, actually 5 people came."},
		{"I mean", "It's good, I mean, really good.", "It's good, I mean, really good."},
		{"no one", "We invited 20, no one came.", "We invited 20, no one came."},
		{"no one after a number word", "I asked three, no one knew.", "I asked three, no one knew."},
		{"number five", "It's on page 2, No. 5 in the list.", "It's on page 2, No. 5 in the list."},
		{"I mean as a filler", "They do it for the money or something because, I mean, the guy knows it.", "They do it for the money or something because, I mean, the guy knows it."},
		{"I mean to", "I gave it to Sam, I mean to call him.", "I gave it to Sam, I mean to call him."},
		{"I mean after a long phrase", "I tried to show the structure of the page, I mean to give it equal weight.", "I tried to show the structure of the page, I mean to give it equal weight."},
		{"scratch that before an unclear rest", "The levels are normal, scratch that, low today.", "The levels are normal, scratch that, low today."},
		{"scratch that before one word", "We need the blue one. Scratch that. Red.", "We need the blue one. Scratch that. Red."},
		{"quoted", `He said "scratch that" and left.`, `He said "scratch that" and left.`},

		{"phrase said again", "I want to I want to go home.", "I want to go home."},
		{"phrase said three times", "It was it was it was fine.", "It was fine."},
		{"phrase meant twice", "I know, I know.", "I know, I know."},
		{"again and again", "He called again and again.", "He called again and again."},
		{"very very", "It's very very very very good.", "It's very very very very good."},
		{"back to back", "Three meetings back to back to back.", "Three meetings back to back to back."},
		{"that that's", "Now that that's done, we can go.", "Now that that's done, we can go."},
		{"told you you", "I told you you should call.", "I told you you should call."},
		{"gave her her", "She gave her her coat.", "She gave her her coat."},
		{"spelled out", "I saw it on C N N and in the U S S R.", "I saw it on C N N and in the U S S R."},
		{"blah blah", "And so on, blah blah blah.", "And so on, blah blah blah."},
		{"much much", "It's much much better, far far away.", "It's much much better, far far away."},
		{"on and on", "It goes on for years and years and years.", "It goes on for years and years and years."},
		{"on and on with a comma", "It took months and months, and months.", "It took months and months, and months."},
		{"what makes a man", "That's what makes a man a man.", "That's what makes a man a man."},
		{"a spade", "Let's call a spade a spade.", "Let's call a spade a spade."},
		{"a friend of a friend", "She's a friend of a friend of mine.", "She's a friend of a friend of mine."},
		{"the day after", "The day after the day after tomorrow.", "The day after the day after tomorrow."},
		{"two clauses", "When they spoke they spoke to each other.", "When they spoke they spoke to each other."},
		{"and I and I", "I came home and I and I fell asleep.", "I came home and I fell asleep."},
		{"numbers twice", "Dial 5 5 5 5 now.", "Dial 5 5 5 5 now."},
	}
	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			if got := CleanWithRules(tt.in); got != tt.want {
				t.Errorf("CleanWithRules(%q)\n got %q\nwant %q", tt.in, got, tt.want)
			}
		})
	}
}

func FuzzCleanWithRules(f *testing.F) {
	f.Add("Tuesday, no wait, Thursday. Scratch that. Sorry, not that")
	f.Add("no no wait sorry actually make that 3")
	f.Fuzz(func(_ *testing.T, text string) { CleanWithRules(text) })
}
