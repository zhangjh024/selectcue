import { landscape } from './landscape.js'
// All three short practice essays are original. Use the arrows to change
// articles, drag over a term, a measurement or a source identifier, then try
// saving a sentence from each essay to the same collection.
const issues = [
  {
    title: 'The space between tasks',
    category: 'Mind & attention',
    place: 'Lakeside',
    paragraphs: [
      'When we switch tasks, a little of our mind stays behind. This quiet effect, known as attention residue, can make it harder to settle into the next thing.',
      'Imagine writing a letter when a message lights up your screen. You answer it quickly. You return to the page, looking for the right word to end that last sentence.',
      'Try leaving a note for a different day. A single line about where to begin tomorrow gives an unfinished thought a place to rest.',
      'Sometimes the most useful thing you can put between two tasks is a little empty space.',
    ],
  },
  {
    title: 'The long way to the lake',
    category: 'The walking issue',
    place: 'Sandstone',
    paragraphs: [
      'On the map, the path to the lake looked like a thin thread. We walked 12.5 miles before the first patch of silver appeared between the trees.',
      'We had started in the dark, following the sound of water running over stones. When the sun came up we could see our tracks on the ridge behind us.',
      'The old boat was still tied to the same post. Someone had painted the oars a bright shade of green.',
      'On the way back, we left the map in a pocket and followed the birds home.',
    ],
  },
  {
    title: 'Following a footnote',
    category: 'Reading the web',
    place: 'Headwaters',
    paragraphs: [
      'A small number at the end of a line can lead to a much longer story. One such reference, RFC 9110, took me from a footnote to a guide to the web.',
      'I had been reading about the messages that travel between a browser and a server. I wanted to know what a particular reply meant.',
      'A search found a dozen explanations. The original document offered a precise definition, a date and a list of earlier documents.',
      'I kept the sentence and its source together. The next person to read my notes could start where I left off.',
    ],
  },
]
const number = Number(new URL(location.href).searchParams.get('p'))
const i = [1, 2, 3].includes(number) ? number - 1 : 0
const chosen = issues[i]
const byId = (id) => document.getElementById(id)
document.title = chosen.title + ' · Fieldnotes'
document.querySelector('h1').textContent = chosen.title
byId('category').textContent = chosen.category
byId('issue').textContent = 'Vol. 0' + (i + 1)
byId('page').textContent = '0' + (i + 1) + ' / 03'
byId('place').textContent = chosen.place
byId('prev').href = '?p=' + (((i + 2) % 3) + 1)
byId('next').href = '?p=' + (((i + 1) % 3) + 1)
for (const text of chosen.paragraphs) {
  const p = document.createElement('p')
  p.textContent = text
  byId('prose').append(p)
}
landscape(document.querySelector('canvas'), i)
