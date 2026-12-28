import ReadingPath from "../../components/common/ReadingPath";
import { publicSeoPages } from "../../lib/publicSeo.mjs";
import LegalLayout from "../../components/trust/LegalLayout";

export default function AboutPage() {
  return (
    <LegalLayout
      eyebrow="About The Prospector"
      title="About The Prospector"
      intro={publicSeoPages["/about"].definition + " " + publicSeoPages["/about"].detail}
    >
      <section id="founder" aria-labelledby="founder-heading">
        <h2 id="founder-heading">Who builds The Prospector</h2>
        <img
          src="/jay-tranberg-headshot.png"
          alt="Jay Tranberg"
          width={160}
          height={160}
          loading="lazy"
          decoding="async"
          style={{ maxWidth: "100%", height: "auto", borderRadius: "0.75rem" }}
        />
        <p><strong>Jay Tranberg</strong>, founder of United Sports Prospects</p>
        <p><a href="/author/jay-tranberg/">Read Jay’s hockey features</a></p>
        <blockquote>
          I built The Prospector to give hockey scouts one place to research
          players, compare what they find, and build a watch list before heading
          to the rink.
        </blockquote>
        <p>
          <a href="https://www.linkedin.com/in/jaytranberg">
            Jay Tranberg on LinkedIn
          </a>
        </p>
      </section>

      <h2>Why It Was Built</h2>
      <p>
        The Prospector was created to give hockey staff a faster, smarter way to
        search, organize, enrich, and evaluate player information across leagues,
        countries, and development paths.
      </p>

      <h2>The Original Mission</h2>
      <p>
        The platform was first built as a secret weapon — a
        practical scouting advantage designed to support hockey operations,
        research, and preparation.
      </p>

      <h2>What It Does</h2>
      <p>
        The Prospector brings together prospect search, player cards, enrichment,
        scouting notes, analytics, world map visualization, external research
        links, and AI-assisted intelligence workflows.
      </p>

      <h2>Human-Centered Scouting</h2>
      <p>
        The platform is built around the belief that data can reveal patterns,
        but scouts provide the context, judgment, and hockey knowledge required
        to make meaningful evaluations.
      </p>

      <h2>Built by App Intelligence.ca</h2>
      <p>
        The Prospector is developed by App Intelligence.ca as a modern
        hockey intelligence system combining software engineering, data
        visualization, practical scouting workflows, and responsible AI.
      </p>

      <h2>The Prospector Standard</h2>
      <p>
        Every player deserves to be evaluated with preparation, curiosity,
        fairness, and respect. The Prospector exists to help organizations find
        talent more efficiently without replacing the people who understand the
        game.
      </p>
      <ReadingPath path="/about" />
    </LegalLayout>
  );
}