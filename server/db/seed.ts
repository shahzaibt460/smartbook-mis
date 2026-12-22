import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { books, users, userActivity } from './schema';

export interface Chapter { title: string; paragraphs: string[] }
const C = (title: string, paragraphs: string[]): Chapter => ({ title, paragraphs });

interface SeedBook {
  title: string; author: string; isbn: string; category: string; condition: string;
  price: number; originalPrice: number; stock: number; color: string; rating: number;
  description: string; chapters: Chapter[];
}

export const SEED_BOOKS: SeedBook[] = [
  {
    title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', isbn: '9780262033848',
    category: 'Computer Science', condition: 'New', price: 2450, originalPrice: 3200, stock: 14,
    color: '#14532d', rating: 4.8,
    description: 'The definitive guide to algorithms — sorting, graphs, dynamic programming and NP-completeness, explained with proofs and real examples.',
    chapters: [
      C('The Role of Algorithms in Computing', [
        'An algorithm is best understood as a precise procedure for solving a problem: a sequence of unambiguous steps that transforms an input into an output. When you type a query into a search engine, unlock a phone with facial recognition, or ask a navigation app for the fastest route, an algorithm is quietly doing the heavy lifting. Studying algorithms is therefore not an abstract exercise — it is studying the recipes that make modern computing possible.',
        'Two questions guide every algorithm designer. First, is the algorithm correct for every allowable input? Second, how efficiently does it run as the input grows? Efficiency is usually measured by counting elementary operations, and we express growth with asymptotic notation such as O(n log n) or O(n squared). An algorithm that feels instant on ten items may be hopeless on ten million, which is why this chapter insists on analysis before implementation.',
        'Throughout this book we return to a simple discipline: state the problem precisely, design a candidate procedure, prove it correct, then analyse its running time and memory use. Those four habits separate a programmer who merely codes from a computer scientist who engineers solutions. Keep them in mind and every later chapter will read as a variation on the same theme.',
      ]),
      C('Sorting and Divide-and-Conquer', [
        'Divide-and-conquer is one of the most powerful ideas in all of algorithm design: split the problem into smaller pieces, solve each piece recursively, and combine the answers. Merge sort embodies the pattern beautifully. It halves the array, sorts each half, then merges the two sorted halves in linear time. The recurrence T(n) = 2T(n/2) + O(n) resolves to O(n log n), a dramatic improvement over the quadratic insertion sort on large inputs.',
        'Quicksort takes the opposite route: partition around a pivot, then recursively sort the two sides. Its average running time is also O(n log n), and in practice it is often the fastest general-purpose sort because it works in place. The lesson is subtle — worst-case guarantees matter, but constants and cache behaviour matter too. A theoretically elegant algorithm must still survive contact with real hardware.',
        'Try it yourself: implement both sorts, generate arrays of a million random integers, and time them. Then deliberately feed quicksort already-sorted data and watch it degrade. That single experiment teaches more about algorithm analysis than pages of theory, because it shows that input distribution shapes performance as surely as code does.',
      ]),
      C('Graphs and Shortest Paths', [
        'Many real problems are naturally graphs: cities connected by roads, web pages linked by hyperlinks, or people connected by friendships. Vertices represent entities and edges represent relationships. Once a problem is phrased as a graph, powerful standard algorithms become available — breadth-first search for unweighted distances, Dijkstra for weighted shortest paths, and minimum spanning trees for building the cheapest possible network.',
        'Dijkstra\'s algorithm maintains, for each vertex, the best distance found so far and repeatedly extracts the closest unsettled vertex, relaxing its outgoing edges. With a binary heap the whole computation runs in O((V + E) log V), easily fast enough for continental road networks. Every time a mapping application reroutes you around traffic, a descendant of Dijkstra is at work behind the scenes.',
        'The deeper moral of this chapter is modelling. Before reaching for code, ask what the vertices and edges are. A scheduling conflict, a social recommendation, a chip layout — all become tractable once the right graph is drawn. Learn to see graphs everywhere, and a large class of problems collapses into a handful of well-understood algorithms.',
      ]),
    ],
  },
  {
    title: 'Clean Code: A Handbook of Agile Software Craftsmanship', author: 'Robert C. Martin', isbn: '9780132350884',
    category: 'Computer Science', condition: 'Like New', price: 1890, originalPrice: 2600, stock: 9,
    color: '#7c2d12', rating: 4.7,
    description: 'Practical principles for writing code that other humans can read, maintain and trust — functions, naming, error handling and testing.',
    chapters: [
      C('Clean Code Reads Like Prose', [
        'Code is read far more often than it is written. For every minute spent typing, professionals spend hours reading — reviewing pull requests, debugging failures, and inheriting systems built by colleagues who have moved on. Writing code that reads well is therefore not vanity; it is the single highest-leverage professional skill a programmer can develop.',
        'Clean code reads like well-written prose. Functions are small, names reveal intent, and control flow is flat and obvious. A reader should be able to skim a module the way they skim a newspaper headline section: understanding the story at each level of abstraction without drowning in detail. When a function needs a comment to explain what it does, the function itself probably needs rewriting.',
        'Start small. Rename one vague variable a day. Extract one long conditional into a named method. Your future self — debugging at midnight under deadline pressure — will thank you more sincerely than any reviewer ever will.',
      ]),
      C('Functions Should Do One Thing', [
        'The first rule of small functions is that they should do one thing, and do it well. If you can describe a function with an "and", it probably does two things. Splitting responsibilities makes code testable, reusable, and honest: each unit can be understood, verified, and changed without side effects leaking across the system.',
        'Arguments are a cost. Zero arguments is ideal; one or two is fine; three demands real justification. Flag arguments that act as mode switches are a smell — they announce that the function does several different things depending on a boolean. Replace them with separate functions whose names state their purpose plainly.',
        'The extraction process is mechanical and forgiving: find a block with a clear purpose, give it a name that reads like the sentence it replaces, and move on. Do this relentlessly and even legacy codebases become navigable within weeks.',
      ]),
      C('Error Handling Without Drama', [
        'Exceptions are for exceptional conditions. Using return codes forces callers to check error flags after every call, cluttering business logic with bookkeeping. A thrown exception, caught at the right boundary, lets the happy path read like the algorithm it implements, while error handling lives in one disciplined place.',
        'Never return null, and never pass null into a function unless the contract explicitly allows it. Null propagates silently until it explodes far from its origin. Prefer empty collections, sentinel objects, or exceptions — anything that fails loudly and immediately instead of corrupting state downstream.',
        'Finally, wrap third-party APIs behind your own thin exceptions. External libraries change; their error types leak into your domain if you let them. A translation layer keeps your code stable and your error messages meaningful to the humans who must act on them.',
      ]),
    ],
  },
  {
    title: 'Data Structures and Algorithms in Python', author: 'Michael T. Goodrich', isbn: '9781119826150',
    category: 'Computer Science', condition: 'New', price: 2100, originalPrice: 2900, stock: 11,
    color: '#1e3a5f', rating: 4.6,
    description: 'A Python-first tour of arrays, trees, heaps, hashing and graph algorithms, with exercises that build genuine problem-solving muscle.',
    chapters: [
      C('Why Data Structures Matter', [
        'A data structure is more than a container; it is a set of promises about how fast operations will be. Python lists promise near-instant appends but expensive insertions in the middle. Dictionaries promise near-instant lookups by surrendering guaranteed ordering of iteration speed. Choosing a structure is choosing which promises your program can afford to keep.',
        'This chapter develops the habit of asking "what operations dominate?" before writing a line of code. If your program mostly looks items up by key, a hash table is kind. If it mostly processes items in arrival order, a queue shines. Performance bugs are usually data-structure bugs wearing disguises.',
        'Python rewards this thinking because its built-in structures are excellent — but only when matched to the access pattern. Benchmark your assumptions. A five-line timing script routinely overturns confident intuitions.',
      ]),
      C('Trees, Heaps and Priority Queues', [
        'A binary search tree stores keys so that lookup, insertion, and deletion each descend a single path from root to leaf. Balanced, it delivers logarithmic time; unbalanced, it degenerates into a linked list. The entire art of tree design is keeping the structure balanced while the data arrives in arbitrary order.',
        'Heaps invert the perspective: they care only about the extremal element. A binary heap guarantees the minimum sits at the top, supporting priority queues, heap sort, and elegant solutions to scheduling problems such as repeatedly merging the two cheapest tasks first.',
        'Notice how a heap is usually stored inside an array, using index arithmetic instead of pointers. Elegance in data structures often means finding the representation that makes the operations fall out almost for free.',
      ]),
      C('Hashing and the Art of the Table', [
        'Hashing converts keys into array indices so that lookup becomes a direct jump rather than a search. When collisions are handled well and load factors stay below roughly 0.7, dictionaries feel like magic: constant time regardless of size. The magic is mathematics — a good hash function spreads keys uniformly, and a resizing policy keeps buckets short.',
        'The practical enemy is the adversarial key set: inputs crafted to collide. Servers accepting user-supplied keys defend themselves with randomized hashing. Understanding this threat transforms hashing from a convenience into a security consideration.',
        'Pair the theory with practice: implement a hash table with chaining, force collisions deliberately, and measure how lookup degrades. You will never look at a dictionary the same way again — which is precisely the point.',
      ]),
    ],
  },
  {
    title: 'Pride and Prejudice', author: 'Jane Austen', isbn: '9780141439518',
    category: 'Literature', condition: 'Good', price: 650, originalPrice: 950, stock: 18,
    color: '#5b21b6', rating: 4.9,
    description: 'Elizabeth Bennet spars with the proud Mr Darcy in Austen\'s witty comedy of manners, love and first impressions.',
    chapters: [
      C('It Is a Truth Universally Acknowledged', [
        'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.',
        '"My dear Mr. Bennet," said his lady to him one day, "have you heard that Netherfield Park is let at last?" Mr. Bennet replied that he had not. "But it is," returned she; "for Mrs. Long has just been here, and she told me all about it." Mr. Bennet made no answer. "Do you not want to know who has taken it?" cried his wife impatiently. "You want to tell me, and I have no objection to hearing it."',
        'This was invitation enough. "Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four to see the place, and was so much delighted with it, that he agreed with Mr. Morris immediately."',
      ]),
      C('The Meryton Assembly', [
        'Mr. Darcy danced only once with Mrs. Hurst and once with Miss Bingley, declined being introduced to any other lady, and spent the rest of the evening in walking about the room, speaking occasionally to one of his own party. Elizabeth, standing near enough to hear, was offered to him by Sir William Lucas — and he turned away with "She is tolerable, but not handsome enough to tempt me," a sentence overheard, repeated, and remembered with amusement rather than offence.',
        'Elizabeth herself possessed a lively wit that found more pleasure in observation than in dancing. She watched the room as a naturalist watches birds: the vanity of some, the kindness of others, and the particular folly of a man who mistakes pride for dignity. First impressions, the novel warns, are the least reliable evidence of all.',
        'By the end of the evening every prejudice in Hertfordshire had been neatly formed, and every one of them would require a whole novel to undo. Austen\'s irony is gentle but unsparing: the characters are never so certain as when they are most mistaken.',
      ]),
      C('A Letter That Changes Everything', [
        'Darcy\'s letter arrived like a verdict. Point by point, with cold precision, it dismantled the tale Elizabeth had believed about Wickham — and with it, her confidence in her own judgment. "I have been a selfish being all my life, in practice, though not in principle," he wrote of himself; yet it was Elizabeth who first applied the confession to herself.',
        '"Till this moment, I never knew myself," she cried, walking her father\'s garden with the letter in her hand. The humiliation she felt was total: she who prided herself on discernment had been credulous toward a flatterer and unjust toward a man whose reserve she had misread as contempt. Austen\'s heroine grows not by triumphing, but by repenting.',
        'And Darcy, for his part, learned that a proposal delivered as a catalogue of condescensions is no proposal at all. Both must change before either can be happy — which is why the novel remains, two centuries on, the truest courtship story ever written.',
      ]),
    ],
  },
  {
    title: 'The Great Gatsby', author: 'F. Scott Fitzgerald', isbn: '9780743273565',
    category: 'Literature', condition: 'Good', price: 720, originalPrice: 1100, stock: 15,
    color: '#713f12', rating: 4.7,
    description: 'Jay Gatsby\'s glittering parties mask a singular obsession in Fitzgerald\'s luminous portrait of the American Jazz Age.',
    chapters: [
      C('In My Younger and More Vulnerable Years', [
        'In my younger and more vulnerable years my father gave me some advice that I\'ve been turning over in my mind ever since. "Whenever you feel like criticizing any one," he told me, "just remember that all the people in this world haven\'t had the advantages that you\'ve had." He didn\'t say any more, but we\'ve always been unusually communicative in a reserved way.',
        'Reserving judgements is a matter of infinite hope. I am still a little afraid of missing something if I forget that, as my father snobbishly suggested, and I\'m suspicious of all who approach me at the train station not with a story of their own. And so, after being three years in the East, I ended up in one of its suburbs.',
        'The orange and white car belonged to Jordan Baker, and the powder-blue limousine was waiting at the station for Daisy Buchanan. Both women shone in the gloom like polished copper, and I wondered how they found Chicago so primal and so new.',
      ]),
      C('The Green Light', [
        'Gatsby believed in the green light, the orgastic future that year by year recedes before us. It eluded us then, but that is no matter — tomorrow we will run faster, stretch out our arms farther. And one fine morning — So we beat on, boats against the current, borne back ceaselessly into the past.',
        'He had been stretching out his arms toward the dark water in a curious way, and, far as I was from him, I could have sworn he was trembling. The light at the end of Daisy\'s dock was close enough to touch, yet everything between Gatsby and that light — wealth, class, time itself — formed a barrier no amount of longing could dissolve.',
        'Fitzgerald\'s sentences perform the very thing they describe: they reach, glitter, and recede. The novel\'s tragedy is not that Gatsby wants too much, but that the object of his wanting stopped existing years before he arrived to claim it.',
      ]),
      C('So We Beat On', [
        'I began to walk about the room, worried and helpless, and thought of the whole vast intricate illusion that dead things make. I sat on the front steps with them while they waited for their car, half delighted and half ashamed, and watched the moon climb over the lawn while the orchestra played something forgotten.',
        'Tomorrow, Gatsby had said — tomorrow we will run faster. It was the promise of a man who believed the past could be repeated by force of will, and the novel honors the nobility of that belief even as it records its cost. Gatsby\'s greatness lies in his capacity for wonder; his ruin lies in what he asked wonder to carry.',
        'And as I sat there, brooding on the old, unknown world, I thought of Gatsby\'s wonder when he first picked out the green light at the end of Daisy\'s dock. He had come a long way to this blue lawn, and his dream must have seemed so close that he could hardly fail to grasp it.',
      ]),
    ],
  },
  {
    title: 'Atomic Habits', author: 'James Clear', isbn: '9780735211292',
    category: 'Business', condition: 'New', price: 1550, originalPrice: 2100, stock: 20,
    color: '#9a3412', rating: 4.8,
    description: 'Tiny changes, remarkable results: a practical framework for building good habits and breaking bad ones, one percent at a time.',
    chapters: [
      C('The Surprising Power of Atomic Habits', [
        'We often convince ourselves that massive success requires massive action. We put pressure on ourselves to make some earth-shattering improvement that everyone will talk about. Meanwhile, improving by just 1 percent is not notable — sometimes it is not even noticeable — but it can be far more meaningful, especially in the long run.',
        'If you can get 1 percent better each day for one year, you will end up thirty-seven times better by the time you are finished. Conversely, if you get 1 percent worse each day for one year, you will decline nearly down to zero. The math of small habits compounds into outcomes that look like luck from the outside.',
        'Habits are the compound interest of self-improvement. The same way that money multiplies through compound interest, the effects of your habits multiply as you repeat them. They seem to make little difference on any single day, yet the impact they deliver over months and years can be enormous.',
      ]),
      C('The Four Laws of Behaviour Change', [
        'Every habit, good or bad, runs through the same four-step loop: a cue triggers a craving, the craving motivates a response, the response delivers a reward, and the reward teaches the brain to repeat the loop. To build a good habit, make it obvious, attractive, easy, and satisfying. To break a bad one, invert each law.',
        'Cue: design your environment so the good choice is the visible choice. Leave the book on the pillow, the guitar in the middle of the room, the running shoes by the door. Willpower is unreliable; scenery is not. People who appear disciplined have usually arranged their surroundings so discipline is rarely required.',
        'Start embarrassingly small. "Read before bed" becomes "read one page." The goal is not the page — it is becoming the kind of person who reads. Identity-based habits stick because behaviour follows belief: every action is a vote for the type of person you wish to become.',
      ]),
      C('Advanced Tactics: Environment and Identity', [
        'You do not rise to the level of your goals; you fall to the level of your systems. A goal is a result you want to achieve, but systems are the processes that lead to those results. Winners and losers share the same goals — it is the system of habits that separates them over time.',
        'Habit stacking borrows a current habit to anchor a new one: after I pour my morning coffee, I will meditate for one minute. The formula is simple — "After [current habit], I will [new habit]" — and it works because your brain already performs the first action automatically, carrying the second along with it.',
        'True behaviour change is identity change. The goal is not to read a book, it is to become a reader. The goal is not to run a marathon, it is to become a runner. Ask yourself at each decision: what would a healthy person do? Then take the smallest vote in that direction, today.',
      ]),
    ],
  },
  {
    title: 'The Lean Startup', author: 'Eric Ries', isbn: '9780307887894',
    category: 'Business', condition: 'Like New', price: 1650, originalPrice: 2400, stock: 8,
    color: '#0f766e', rating: 4.5,
    description: 'Build-measure-learn: how disciplined experimentation lets startups create products customers actually want.',
    chapters: [
      C('Start With Vision, Validate With Learning', [
        'A startup is a human institution designed to create a new product or service under conditions of extreme uncertainty. That uncertainty is not an excuse for guesswork — it is a demand for a different management discipline, one based on rigorous experimentation rather than five-year plans and market-size spreadsheets.',
        'The central hypothesis of lean thinking is that the primary measure of progress is validated learning: demonstrated knowledge about what customers value. Revenue, page views, and press releases can all lie. Learning — evidence that a specific assumption about customers is true or false — cannot.',
        'Entrepreneurs must therefore become scientists of their own businesses. State the hypothesis, design the experiment, measure the result, and decide: persevere, pivot, or perish. Each loop is faster and cheaper than the last, if you let it be.',
      ]),
      C('The Build-Measure-Learn Loop', [
        'The core cycle is deceptively simple. Build a minimum viable product — the version with just enough features to learn from real customers. Measure how those customers actually behave, not how they say they will. Learn whether to pivot, changing strategy while keeping the vision, or persevere with the current course.',
        'Vanity metrics are the enemy of this loop. A rising chart of registered users means nothing if nobody returns. Cohort analysis — grouping users by when they joined and tracking their behaviour over time — reveals whether the product creates lasting value or merely a brief novelty spike.',
        'Speed of the loop is a competitive advantage. The faster you cycle, the sooner false assumptions die cheap deaths in the lab instead of expensive ones in the market. Shorten every delay between build and measurement, and learning compounds.',
      ]),
      C('Validated Learning and Pivots', [
        'A pivot is a structured course correction designed to test new fundamental hypotheses about the product, strategy, and growth engine. It is not failure; it is the planned alternative when the data says the current path leads nowhere worth going.',
        'The zoom-in pivot focuses on a feature that users love disproportionately. The customer-segment pivot redraws who the product serves. The platform pivot flips between application and infrastructure. Each is a hypothesis with an experiment attached, not a desperate lunge.',
        'Founders who fear pivots treat their first idea as identity. Founders who survive treat ideas as hypotheses and their egos as expendable. The vision stays fixed; everything else is negotiable in the face of evidence.',
      ]),
    ],
  },
  {
    title: 'Zero to One', author: 'Peter Thiel', isbn: '9780804139298',
    category: 'Business', condition: 'New', price: 1750, originalPrice: 2500, stock: 12,
    color: '#1e293b', rating: 4.6,
    description: 'Notes on startups: why monopolies are good, competition is for losers, and secrets drive progress.',
    chapters: [
      C('The Challenge of the Future', [
        'Every moment in business happens in clear view of those paying attention. The future is not a drumbeat of progress; progress can take many forms, and when people say the future means computers, they miss the point that the most valuable companies of the coming decades will do something entirely new.',
        'Zero to one is horizontal progress: copying what works, taking things that are known and rolling them out across the world. One to N is vertical progress: creating something new that has never existed before. Globalization is one-to-N; technology is zero-to-one. Only zero-to-one creates real value.',
        'The great secret of our time is that there are still uncharted frontiers to explore and new inventions to create. Indefinite optimism is a problem because it makes the future feel inevitable. Definite optimism — believing the future will be better if we make it so — is the engine of every great company.',
      ]),
      C('Competition Is for Losers', [
        'Business is not war games. Capitalism and competition are opposites. Under capitalism, a company profits when it creates value for others; under competition, it profits by capturing value rather than creating it. Pure competition destroys profit, leaves founders with no options, and makes companies sad.',
        'Great companies create value and capture a share of it. The paradox is that a company escapes competition precisely by being so good at what it does that no other firm can offer a close substitute — that is, by achieving a monopoly in its niche. Monopoly is good when it arises from superior value creation.',
        'Start small and monopolize a niche before expanding. If you cannot define a useful niche that you can dominate, you do not yet understand your market. Domination first, expansion second — always in that order.',
      ]),
      C('Secrets and the Future', [
        'Every great company is built on a secret: something valuable that few people understand. There are many secrets out there waiting to be discovered, because most people never look for secrets at all. The most common form of pessimism is the belief that great truths are undiscovered.',
        'To find secrets, ask questions nobody else is asking. What important truth do very few people agree with you on? What valuable company is nobody building? The answers will not be found in spreadsheets; they require the harder work of independent thinking.',
        'Progress depends on the secrets founders uncover, but it also depends on whether primal, dirty, and constructive secrets survive scrutiny. The best secrets are the ones that help everyone — a cure, a clean source of energy, a way to let a billion people learn. Find one, and build.',
      ]),
    ],
  },
  {
    title: 'A Brief History of Time', author: 'Stephen Hawking', isbn: '9780553380163',
    category: 'Science', condition: 'Good', price: 1100, originalPrice: 1600, stock: 13,
    color: '#164e63', rating: 4.8,
    description: 'From the Big Bang to black holes, Hawking explains the universe\'s deepest questions in language anyone can follow.',
    chapters: [
      C('Our Picture of the Universe', [
        'A well-known story tells of a learned man who declared that the Earth rests on the back of a giant tortoise. When his audience laughed, he replied that the tortoise stood on another tortoise, and so on. Modern cosmology faces the same regress: what supports the universe? For most of history the question was thought metaphysical, until evidence showed the universe is expanding.',
        'Observations of distant galaxies reveal they are moving away from us in every direction, at speeds proportional to their distance. Extrapolating backward suggests the universe began, roughly fifteen billion years ago, from a state of unimaginable density. The Big Bang was not an explosion in space; it was an expansion of space itself.',
        'The expanding-universe picture transforms old questions. If space itself grows, then "where did it expand from?" may be as meaningless as asking what lies north of the North Pole. Good physics begins by recognising which questions dissolve under scrutiny.',
      ]),
      C('Space and Time', [
        'Newton believed space and time were absolute, a fixed stage on which events occur. Einstein replaced the stage with something stranger: space and time are woven together into spacetime, and massive objects curve it. Earth orbits the Sun not because a force pulls it, but because it follows the straightest possible path through curved spacetime.',
        'The most dramatic consequence is that time itself flows at different rates in different places. Clocks near a massive body tick more slowly; clocks in fast motion tick more slowly. These are not philosophical speculations but measurements, confirmed daily by satellite navigation systems that would drift by kilometres without relativistic corrections.',
        'Time, it turns out, is not a river in which we swim. It is one dimension of a four-dimensional fabric, and our experience of its flow is woven into the fabric itself — along with the thermodynamic arrow that forbids eggs from unbreaking.',
      ]),
      C('Black Holes and the Nature of Time', [
        'When a massive star exhausts its fuel, gravity may crush it beyond any known resistance, creating a singularity where density becomes infinite and the known laws of physics break down. Around a black hole, escape velocity exceeds the speed of light itself, so nothing — not even light — can climb out. It is the most extreme prediction of general relativity.',
        'Hawking showed that black holes are not perfectly black: quantum effects at the event horizon cause them to radiate slowly, evaporating over immense timescales. In doing so he fused relativity, quantum theory, and thermodynamics into a single unsettling picture.',
        'The fate of information that falls into a black hole remains one of physics\' deepest open questions. Whatever the answer, the black hole stands as proof that the universe still keeps secrets far stranger than our best theories — and that humility is the beginning of cosmology.',
      ]),
    ],
  },
  {
    title: 'Sapiens: A Brief History of Humankind', author: 'Yuval Noah Harari', isbn: '9780062316097',
    category: 'History', condition: 'New', price: 1950, originalPrice: 2800, stock: 16,
    color: '#854d0e', rating: 4.8,
    description: 'How an insignificant ape came to rule the planet — through shared myths, money, and empires.',
    chapters: [
      C('An Animal of No Significance', [
        'One hundred thousand years ago, at least six different species of human-like apes lived on Earth. Today there is just one. Homo sapiens — the humans who now dominate the planet — were once a marginal species, scattered thinly across Africa, easily outmatched by predators larger and stronger. Nothing in our anatomy predicted our ascendancy.',
        'Then, around seventy thousand years ago, something changed in the sapiens brain. We call it the Cognitive Revolution: the ability to transmit information about things that do not exist. Lions, gods, nations, corporations — the stories we invented cooperated to govern behaviour more powerfully than any instinct. Myth became our superpower.',
        'The Agricultural Revolution followed, and though it fed billions, it may have made individual lives worse: longer hours, narrower diets, and new diseases. History rarely moves in straight lines of progress. It moves by trading one set of problems for another, larger one.',
      ]),
      C('The Order of Money', [
        'Money is the most ubiquitous and efficient system of mutual trust ever devised. A coin works because strangers agree it has value. Unlike barter, money requires no coincidence of wants; unlike trust between neighbours, it scales to millions of anonymous partners. Empires ran on it, and the modern world would stop without it.',
        'Historians used to imagine the first coins as receipts for real value. In truth, value was always a story we told together — a shared myth about gold, paper, or digits in a database. The story is fiction, but fiction that moves armies and builds cities is fiction with consequences.',
        'Understanding money as imagination is the key to understanding all large-scale human cooperation. Nations, companies, and religions are likewise intersubjective realities: they exist only because enough people believe in them, and they vanish the moment belief does.',
      ]),
      C('The Millionaire\'s Dilemma of Empire', [
        'Empires are history\'s most successful political form: the ability to rule culturally different peoples under one government. Rome held the Mediterranean world together for centuries not merely by legions, but by offering conquered peoples a shared political identity they could adopt.',
        'Yet empires carried a fatal arithmetic. Administering diversity cost more with every mile from the capital, and the very roads and laws that unified the realm also spread the ideas that eventually split it. Every empire contains the blueprint of its own dissolution.',
        'Today we live in the first empire that does not call itself one: the global empire of money and markets, which rules without a king. Whether it proves more durable than Rome is a question our descendants will answer — perhaps by studying chapters like this one.',
      ]),
    ],
  },
  {
    title: 'The Silk Roads: A New History of the World', author: 'Peter Frankopan', isbn: '9781101971003',
    category: 'History', condition: 'Good', price: 2050, originalPrice: 3000, stock: 7,
    color: '#7f1d1d', rating: 4.6,
    description: 'A sweeping re-centring of world history on the networks of trade and ideas connecting East and West.',
    chapters: [
      C('The Axis of the Ancient World', [
        'For centuries, school textbooks placed Europe at the centre of the world story. Peter Frankopan argues the true axis ran elsewhere: in the mountain ranges, deserts and oases of Central Asia, where networks of trade linked China, Persia and the Mediterranean long before any European ship rounded a cape.',
        'Silk was merely the most glamorous cargo. Along the same routes travelled glassware, spices, paper-making techniques, astronomical tables, and religions themselves. Buddhism reached China, Islam reached Indonesia, and Nestorian Christianity reached Xi\'an — all carried by merchants as much as by missionaries.',
        'To follow the Silk Roads is to discover that globalisation is not a modern invention but a modern acceleration. The world was connected, deeply and profitably, a thousand years before the telegraph made connection instant.',
      ]),
      C('Persia and the Golden Age', [
        'Between the sixth and eleventh centuries, the region from Persia to Central Asia produced an astonishing flowering: algebra, algorithms, hospitals, star catalogues, and poetry that still reads as modern. Baghdad\'s House of Wisdom translated, refined, and extended the learning of Greece, Persia and India alike.',
        'This was no accident of genius but of geography and policy. Tax incentives drew merchants; protected caravanserais drew scholars; a single currency zone drew everyone. Knowledge, like silk, moved fastest where roads were safe and tolls were sane.',
        'Europe inherited this learning largely through translation in Spain and Sicily, centuries later. The debt is recorded in our vocabulary — algebra, algorithm, alcohol, zenith — words that are fossils of the roads they travelled.',
      ]),
      C('A New Centre of Gravity', [
        'The twenty-first century has watched the axis of the world swing back eastward, toward the region where the Silk Roads always ran. Economists speak of the Asian century; historians are tempted to smile. The centre of gravity moved west for a few centuries. It is moving back.',
        'Frankopan\'s lesson is humbling for any civilisation that believes its dominance is permanent. Networks outlive empires. Cities rise on trade routes and fall when routes shift, but the connecting instinct — exchange goods, ideas and people — persists through every regime.',
        'To read the Silk Roads is to understand that the map of power is drawn, redrawn, and drawn again — and that the pen is held, more often than we admit, by merchants.',
      ]),
    ],
  },
  {
    title: 'The Selfish Gene', author: 'Richard Dawkins', isbn: '9780198788607',
    category: 'Science', condition: 'Fair', price: 950, originalPrice: 1500, stock: 6,
    color: '#365314', rating: 4.5,
    description: 'Dawkins\' gene\'s-eye view of evolution: why natural selection acts on genes, and how altruism evolves.',
    chapters: [
      C('The Long Line of Ancestors', [
        'Every one of us is the temporary product of an unbroken line of ancestors stretching back to the first replicating molecules in Earth\'s oceans. Each ancestor succeeded, against long odds, in reproducing before dying. We are the inheritors of roughly three billion years of unbroken success.',
        'Dawkins asks us to shift perspective: instead of the organism, consider the gene — a stretch of DNA that copies itself, with varying fidelity, into the next generation. Bodies are survival machines built by genes to protect and propagate their copies. This "gene\'s-eye view" reorganises much of evolutionary biology around a single illuminating principle.',
        'The selfish gene is not a metaphor for human selfishness. Genes have no intentions. But their differential survival explains why organisms behave as if they were ruthlessly designed to maximise the replication of their genes — including, paradoxically, through acts of apparent self-sacrifice.',
      ]),
      C('Kin Selection and Altruism', [
        'Why would an animal risk its life for a relative? Hamilton\'s rule gives the answer: altruism evolves when the benefit to relatives, discounted by relatedness, exceeds the cost to the actor. A parent shares half its genes with each child; a full sibling likewise. Saving two brothers, genetically speaking, is worth more than saving yourself.',
        'This explains the sterile worker ants and bees, whose altruism is total because they share three-quarters of their genes with sisters. It also explains subtler courtesies: alarm calls, food sharing, and mobbing of predators, all calibrated by the mathematics of relatedness.',
        'Reciprocal altruism extends the logic beyond kin: I scratch your back, you scratch mine, and both genes profit — provided cheaters are detected and punished. Evolution, it turns out, invented cooperation long before morality gave it a name.',
      ]),
      C('Memes: The New Replicators', [
        'In his final chapter Dawkins proposed that culture, too, evolves by replication. A meme — a tune, a catchphrase, an idea — copies itself from brain to brain, succeeding or failing on its own merits: catchy enough to be repeated, memorable enough to survive retelling.',
        'Memes compete for the limited resource of human attention just as genes compete for bodies. Some spread because they are true or useful; many spread merely because they are vivid. The internet has since industrialised meme replication beyond anything Dawkins could have pictured.',
        'We are, he concluded, built as gene machines, but we need not remain prisoners of our replicators. For the first time in the history of life, one species can consciously examine its own survival machines — and, sometimes, choose which replicators to obey.',
      ]),
    ],
  },
  {
    title: 'Principles of Economics', author: 'N. Gregory Mankiw', isbn: '9780357133491',
    category: 'Business', condition: 'New', price: 2300, originalPrice: 3100, stock: 10,
    color: '#0c4a6e', rating: 4.4,
    description: 'Supply and demand, elasticity, and the ten principles that govern how economies actually work.',
    chapters: [
      C('Ten Principles of Economics', [
        'Economics begins with scarcity: because resources are limited, choices must be made, and every choice has a cost. Mankiw\'s first principles — people face trade-offs, the cost of something is what you give up, rational people think at the margin — are simple to state and surprisingly hard to internalise.',
        'Trade can make everyone better off, markets are usually a good way to organise activity, and governments can sometimes improve upon market outcomes. These propositions, taken together, describe both the power of economics and its limits: the same discipline that explains efficiency also explains when efficiency is not enough.',
        'Thought of rightly, economics is not a collection of opinions but a way of seeing. Observe a queue, a price change, a headline tax — and the principles begin to hum beneath the surface of everyday life.',
      ]),
      C('Supply, Demand and Equilibrium', [
        'The law of demand states that, other things equal, a lower price raises the quantity demanded. The law of supply runs the other way. Where the two curves cross, the market settles into equilibrium — a price at which the intentions of buyers and sellers agree, and no one has reason to change behaviour.',
        'Shifts of the curves, not movements along them, explain price changes. A new technology shifts supply outward and lowers price; rising incomes shift demand for normal goods outward and raise it. Most newspaper economics confuses these two motions, and most policy errors follow from the confusion.',
        'Elasticity measures how strongly quantity responds to price. necessities are inelastic — we buy them regardless — while luxuries are elastic. Tax policy, incidentally, fastens on inelastic goods for exactly this reason: people cannot easily flee the tax.',
      ]),
      C('Markets, Welfare and Policy', [
        'A competitive equilibrium maximises total surplus: the sum of what buyers gain and sellers gain. That invisible-hand result is economics\' most profound theorem, and also its most abused. It holds under specified conditions — many traders, full information, no externalities — which real markets satisfy only approximately.',
        'Externalities such as pollution break the correspondence between private and social cost, inviting Pigouvian taxes or regulation. Public goods invite free-riding and must often be funded collectively. The economist\'s craft is knowing which failure matters most in the case at hand.',
        'Policy, finally, is economics applied under uncertainty and values. Principles tell us the consequences of choices; they cannot tell us which consequences we should prefer. That judgment belongs, rightly, to citizens.',
      ]),
    ],
  },
  {
    title: 'To Kill a Mockingbird', author: 'Harper Lee', isbn: '9780061120084',
    category: 'Literature', condition: 'Like New', price: 780, originalPrice: 1200, stock: 17,
    color: '#134e4a', rating: 4.9,
    description: 'Through Scout Finch\'s eyes, a small Southern town confronts conscience, courage and racial injustice.',
    chapters: [
      C('When He Was Nearly Thirteen', [
        'When he was nearly thirteen, my brother Jem got his arm badly broken at the elbow. When it healed, and Jem\'s fears of never being able to play football were assuaged, he was seldom self-conscious about his injury. His left arm was somewhat shorter than his right; when he stood or walked, the back of his hand was at right angles to his body, his thumb parallel to his thigh.',
        'The summer Boo Radley\'s was the last summer the children of Maycomb County would know innocence in its older sense. The house stood a block from our own, a court of secrets and dread, and every game the children played ended at its fence.',
        'Scout narrates from adulthood, looking back with a double vision: the child\'s literal eye and the woman\'s knowing heart. Almost everything in the novel is filtered through that tender, ironic distance.',
      ]),
      C('Atticus and the Trial', [
        'Atticus Finch was defending Tom Robinson, a Black man falsely accused, in a courtroom of the 1930s South. "I couldn\'t fix it," he told his daughter later. "You never really understand a person until you consider things from his point of view — until you climb into his skin and walk around in it." The lesson, delivered quietly, outlives the verdict.',
        'The trial scenes are the novel\'s furnace. Evidence demolished the accusation piece by piece, and still the jury convicted — because Maycomb\'s code demanded it. Lee shows how prejudice survives refutation: it was never a conclusion, so it could not be disproven.',
        'Yet something did change. The Black community\'s quiet solidarity in the gallery, and a sheriff\'s altered testimony, mark the novel\'s belief that conscience, though often defeated, is never wholly extinguished.',
      ]),
      C('Most People Are Nice', [
        '"Out there" — Jem gestured vaguely toward the Radley place — "there are plenty of good people. Most people are nice, Scout, when you finally see them." The sentence arrives after terror, after Boo Radley emerges from the shadows to save the children, after Atticus and the sheriff argue over the meaning of shielding the innocent.',
        'Boo, the town\'s phantom for three decades, proves the novel\'s thesis in flesh: the recluse everyone feared was the neighbour who had left gifts in a tree and mended a child\'s trousers in the night. Courage, Atticus taught, is knowing you are licked before you begin but beginning anyway.',
        'Mockingbirds, Lee tells us, harm no one; they sing for our pleasure. To kill one is therefore the purest sin her characters know. The novel endures because its moral arithmetic remains uncomfortably exact.',
      ]),
    ],
  },
  {
    title: 'The Pragmatic Programmer', author: 'David Thomas & Andrew Hunt', isbn: '9780135957059',
    category: 'Computer Science', condition: 'New', price: 2200, originalPrice: 3000, stock: 9,
    color: '#581c87', rating: 4.7,
    description: 'Your journey to mastery: career craft, coding techniques, and the mindset of the pragmatic programmer.',
    chapters: [
      C('A Pragmatic Philosophy', [
        'The pragmatic programmer differs from the academic and the hobbyist in one respect: responsibility. Pragmatism is taking responsibility for your own work and its consequences — for the code you write, the estimates you give, and the systems you ship into the world.',
        'Good enough software is a deliberate trade-off, not an excuse. The pragmatic programmer avoids both gold-plating and corner-cutting by asking what the user actually needs, shipping that, and iterating. Perfection delayed indefinitely is usually just fear wearing a tie.',
        'Care about your craft. Why spend your life developing software unless you care about doing it well? The alternatives are just a job. Craftsmanship is the difference.',
      ]),
      C('DRY and Orthogonality', [
        'Every piece of knowledge in a system should have a single, unambiguous, authoritative representation. This is the DRY principle — Don\'t Repeat Yourself. Duplication is not merely inefficiency; it is a bet that the world will never change its mind. It always changes its mind.',
        'Orthogonality means independence: changing one aspect of a system should not force changes in unrelated aspects. A codebase where a new database requires editing forty files is not orthogonal, and its maintenance bill compounds with every feature.',
        'When you feel the urge to copy-paste a block "just this once", stop. Extract the shared knowledge, name it well, and let the compiler and the test suite guard the boundary. Your future maintenance self is counting on it.',
      ]),
      C('Tracer Code and Prototyping', [
        'Tracer code is a thin end-to-end slice through a system: just enough of every layer to prove the architecture works, built to be thrown away in spirit if not in file. Like a tracer bullet in the military, it shows you whether your aim is true before you invest in the full calibre.',
        'Prototyping explores unknowns, but prototypes are disposable by definition. The pragmatic programmer throws prototype code away rather than polishing it into production, because code written to explore is written without the discipline production demands.',
        'Invest in an editor you know deeply, learn your debugger, and automate the repetitive. Small daily efficiencies, compounded over a career, are the difference between a programmer and a pragmatic programmer.',
      ]),
    ],
  },
  {
    title: 'Guns, Germs, and Steel', author: 'Jared Diamond', isbn: '9780393357562',
    category: 'History', condition: 'Good', price: 1800, originalPrice: 2700, stock: 8,
    color: '#78350f', rating: 4.4,
    description: 'Why did history unfold so unequally across continents? Diamond\'s geographic answer to the fate of societies.',
    chapters: [
      C('The Question of Yali', [
        'In 1972, Jared Diamond was working in New Guinea when a local politician named Yali asked him a deceptively simple question: "Why is it that you white people developed so much cargo and brought it to New Guinea, but we black people had little cargo of our own?" Diamond\'s journey through that question became this book.',
        'Popular answers invoke biology or culture — but Diamond finds them both unconvincing, and offensive. His alternative is geography: differences in continental shape, climate, available plants and animals, and disease burdens set the initial conditions from which divergent histories grew.',
        'Where domesticable animals and fertile crops existed, food production began earliest, freed labour for specialisation, and set off a cascade: denser populations, writing, states, steel. Where the raw materials were absent, the cascade never started — through no fault of the people involved.',
      ]),
      C('The Luck of the Draw', [
        'Eurasia\'s east-west axis meant crops and animals could spread across similar latitudes, sharing day length and climate. The Americas and Africa run north-south, so crops moving across latitudes faced alien seasons at every step. A humble fact of orientation shaped the speed of agricultural diffusion across millennia.',
        'Domestication, meanwhile, was a lottery. Of the world\'s fourteen most promising large mammals, thirteen were Eurasian. The Americas contributed llamas and guinea pigs; Africa, almost nothing that could be tamed. Germs followed the same geography: crowd diseases of livestock became, on contact, the deadliest weapons in history.',
        'Diamond\'s continental explanation does not deny human agency; it situates it. Given different starting hands, equally inventive peoples built unequal histories. The book remains controversial precisely because its answer is so material.',
      ]),
      C('The Fate of Societies', [
        'History\'s broad patterns, Diamond argues, were set by the availability of food production, germs, technology, and writing — proximate causes that themselves trace back to geography. Ultimate explanations, he insists, must be sought in environmental differences, not in the alleged biology of peoples.',
        'The argument has drawn critics: historians who find continents treated as characters, and economists who stress institutions. But even its critics concede the core provocation — that explaining global inequality by inherent superiority is neither science nor honesty.',
        'Whatever its simplifications, Guns, Germs, and Steel taught a generation to ask better questions: why here, why then, and what, if anything, could have been otherwise? Few popular books have changed the questions more.',
      ]),
    ],
  },
  {
    title: 'Cosmos', author: 'Carl Sagan', isbn: '9780345539434',
    category: 'Science', condition: 'New', price: 1350, originalPrice: 1900, stock: 12,
    color: '#1e3a8a', rating: 4.8,
    description: 'Sagan\'s voyage through space and time — from the Library of Alexandria to the edge of the observable universe.',
    chapters: [
      C('The Shores of the Cosmic Ocean', [
        'The Cosmos is all that is or ever was or ever will be. Our feeblest attempts at mathematics have preferred to explore the edges. The size and age of the Cosmos are beyond ordinary human understanding. Lost somewhere between immensity and eternity is our tiny blue planet.',
        'Sagan writes as a guide for travellers who will never leave Earth: the ship is imagination, the itinerary is everything. From the caves of prehistory to the Viking landers on Mars, Cosmos argues that exploration is not an escape from humanity but its deepest expression.',
        'Somewhere, something incredible is waiting to be known. The sentence could serve as the book\'s motto — a reminder that ignorance, honestly faced, is not humiliation but invitation.',
      ]),
      C('The Harmony of the World', [
        'Kepler discovered that planets move in ellipses, sweeping equal areas in equal times, with periods proportional to the three-halves power of their distances. He found these laws while searching, half-mystically, for the music of the spheres — and the music turned out to be mathematics.',
        'Newton then showed that a single law of gravity explains both the falling apple and the orbiting Moon. The universe, Sagan marvels, is under no obligation to make sense to us — yet it does, in places, deeply. That intelligibility is the most astonishing fact science knows.',
        'Every law we discover is a verse of that harmony translated into symbols. Poetry and physics, Sagan insists, are not rivals: both are attempts to say truly what the world is like.',
      ]),
      C('Who Speaks for Earth?', [
        'The fate of our world hangs on decisions made by creatures who barely understand the system they inhabit. Our custom of companies and nations is hopelessly inadequate when faced with problems that transcend national boundaries, as climate change — Sagan\'s closing concern — unmistakably does.',
        'Sagan\'s remedy is not despair but responsibility: a species that can weigh the air of another planet can learn to weigh the consequences of its own actions. Decency, he argued, is a survival trait for a technological civilisation.',
        'For small creatures such as we, the vastness is bearable only because of love. We are star-stuff contemplating the stars — and that contemplation, pursued honestly, might yet save us.',
      ]),
    ],
  },
];

let seeded = false;

export function seedDatabase() {
  if (seeded) return;
  seeded = true;
  const now = new Date().toISOString();

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smartbook.com').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@1234';
  const adminName = process.env.ADMIN_NAME || 'System Admin';

  let admin = db.select().from(users).where(eq(users.email, adminEmail)).get();
  if (!admin) {
    const hash = bcrypt.hashSync(adminPassword, 10);
    const [row] = db
      .insert(users)
      .values({ name: adminName, email: adminEmail, passwordHash: hash, role: 'admin', status: 'active', dailyGoalPages: 20, createdAt: now })
      .returning()
      .all();
    admin = row;
    console.log(`[seed] Admin created: ${adminEmail}`);
  } else if (admin.role !== 'admin') {
    db.update(users).set({ role: 'admin' }).where(eq(users.id, admin.id)).run();
  }

  // Live-activity row for the admin so the monitor always lists them.
  const adminActivity = db.select().from(userActivity).where(eq(userActivity.userId, admin.id)).get();
  if (!adminActivity) {
    db.insert(userActivity).values({
      userId: admin.id, userName: admin.name, userEmail: admin.email, role: 'admin',
      currentBookTitle: '—', currentPage: 0, totalPages: 0,
      lastViewedCatalog: 'All Books', lastAction: 'Signed in as System Admin', updatedAt: now,
    }).run();
  }

  // Dedicated permanent seller: SmartBook Official Store (seller@smartbook.com).
  const sellerEmail = (process.env.SELLER_EMAIL || 'seller@smartbook.com').toLowerCase();
  const sellerPassword = process.env.SELLER_PASSWORD || 'Seller@1234';
  const sellerNameCfg = process.env.SELLER_NAME || 'SmartBook Official Store';
  let officialSeller = db.select().from(users).where(eq(users.email, sellerEmail)).get();
  if (!officialSeller) {
    const hash = bcrypt.hashSync(sellerPassword, 10);
    const [row] = db
      .insert(users)
      .values({ name: sellerNameCfg, email: sellerEmail, passwordHash: hash, role: 'seller', status: 'active', dailyGoalPages: 20, createdAt: now })
      .returning()
      .all();
    officialSeller = row;
    console.log(`[seed] Official seller created: ${sellerEmail}`);
  } else if (officialSeller.role !== 'seller') {
    db.update(users).set({ role: 'seller' }).where(eq(users.id, officialSeller.id)).run();
  }
  const sellerActivity = db.select().from(userActivity).where(eq(userActivity.userId, officialSeller.id)).get();
  if (!sellerActivity) {
    db.insert(userActivity).values({
      userId: officialSeller.id, userName: officialSeller.name, userEmail: officialSeller.email, role: 'seller',
      currentBookTitle: '—', currentPage: 0, totalPages: 0,
      lastViewedCatalog: 'All Books', lastAction: 'Official Store signed in', updatedAt: now,
    }).run();
  }

  const existing = db.select().from(books).all();
  if (existing.length === 0) {
    const insert = db.insert(books).values(
      SEED_BOOKS.map((b, i) => ({
        sellerId: officialSeller!.id,
        sellerName: officialSeller!.name,
        title: b.title,
        author: b.author,
        isbn: b.isbn,
        category: b.category,
        condition: b.condition as 'New' | 'Like New' | 'Good' | 'Fair',
        price: b.price,
        originalPrice: b.originalPrice,
        stock: b.stock,
        coverUrl: '',
        coverColor: b.color,
        description: b.description,
        rating: b.rating,
        chaptersJson: JSON.stringify(b.chapters),
        createdAt: new Date(Date.now() - i * 86400000).toISOString(),
      })),
    );
    insert.run();
    console.log(`[seed] Inserted ${SEED_BOOKS.length} catalog books owned by ${officialSeller!.email}`);
  } else {
    // Upgrade path: catalog formerly seeded under the admin now belongs to the Official Store.
    const migrated = db.select().from(books).where(eq(books.sellerId, admin.id)).all();
    if (migrated.length > 0) {
      db.update(books)
        .set({ sellerId: officialSeller.id, sellerName: officialSeller.name })
        .where(eq(books.sellerId, admin.id))
        .run();
      console.log(`[seed] Migrated ${migrated.length} catalog book(s) to ${officialSeller.email}`);
    }
  }
}
