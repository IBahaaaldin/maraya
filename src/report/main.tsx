import { render } from 'preact';
import '@fontsource-variable/reem-kufi';
import './report.css';
import results from 'virtual:results';
import { Hero } from './hero.tsx';
import { Replays } from './replays.tsx';
import { Scores } from './scores.tsx';
import { Try } from './try.tsx';

const REPO = 'https://github.com/IBahaaaldin/maraya';

function Report() {
  return (
    <>
      <header class="masthead">
        <span class="wordmark">
          Maraya <span lang="ar">مرايا</span>
        </span>
        <nav aria-label="Page">
          <a href="#results">Results</a>
          <a href="#try">Try it</a>
          <a href="./live.html">Test a model</a>
          <a href="#method">Method</a>
          <a href={REPO}>GitHub</a>
        </nav>
      </header>
      <main>
        <section class="hero">
          <h1>Can AI agents use Arabic websites?</h1>
          <p>
            On an Arabic site two things change at once: the <em class="language">words</em>, and
            the <em class="layout">direction of the whole page</em>. When an agent fails there,
            nobody can tell which one caused it. Maraya changes them one at a time.
          </p>
          <Hero />
        </section>

        <section id="results">
          <h2>Results</h2>
          <Scores models={results} />
        </section>

        <section id="try">
          <h2>Try a task yourself</h2>
          <p class="lead">
            The same sites and the same grading that a model gets. Change the language or the layout
            at any moment and your progress stays.
          </p>
          <Try />
          <p>
            Or <a href="./live.html">let your own AI model do it</a> and watch it work.
          </p>
        </section>

        {results.length > 0 && (
          <section id="replays">
            <h2>Watch the runs</h2>
            <p class="lead">
              Every run is stored as a list of actions and played back on the real site, click by
              click.
            </p>
            <Replays models={results} />
          </section>
        )}

        <section id="method">
          <h2>How it works</h2>
          <div class="method">
            <div>
              <h3>The test</h3>
              <p>
                Four sites, twenty tasks, four versions of each. The agent sees screenshots only and
                has a mouse, a keyboard and 30 steps. Its instructions never mention Arabic or
                direction.
              </p>
              <p>
                Code compares the saved data with the correct answer. One extra item in the cart is
                a failure. No model grades another model.
              </p>
            </div>
            <div>
              <h3>The checks on the test</h3>
              <ul>
                <li>Every control in a mirrored page is the exact reflection of its twin.</li>
                <li>A scripted player can finish every task in every version.</li>
                <li>Doing nothing fails every task.</li>
                <li>Every replay ends with the same data as the real run.</li>
              </ul>
            </div>
            <div>
              <h3>What it cannot tell you</h3>
              <p>
                The sites are small and tidy, so gaps on real Arabic sites may be larger. Twenty
                tasks can only show large effects. Dialects and Arabic-Indic digits are not covered.
              </p>
              <p>
                <a href={`${REPO}/blob/main/docs/DESIGN.md`}>Read the full design</a>, written
                before any model was run.
              </p>
            </div>
          </div>
        </section>
      </main>
      <footer>
        <p>
          Made by <a href="https://github.com/IBahaaaldin">Bahaa Mohammed</a>. MIT licence. All
          shops, people and money on the test sites are invented.
        </p>
      </footer>
    </>
  );
}

render(<Report />, document.getElementById('report')!);
