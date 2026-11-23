import "./ProductTestimonials.css";

const testimonials = [
  {
    name: "Eric",
    role: "Scout",
    quote: "The information at my fingertips is essential for my workflow.",
  },
  {
    name: "Jessica",
    role: "Family",
    quote:
      "I have a way to support, track, and remember how well my son is playing, and I can update the stats after each game. I get my name on the hockey card for life.",
  },
  {
    name: "James",
    role: "Player",
    quote:
      "Now I have real stats that the scouts can see, and my family and fans can participate in preserving those memories.",
  },
];

export default function ProductTestimonials({ className = "" }) {
  return (
    <section
      className={`usp-testimonials ${className}`.trim()}
      aria-labelledby="usp-testimonials"
    >
      <div className="usp-section-heading centered">
        <h2 id="usp-testimonials">What members say</h2>
      </div>

      <div className="usp-testimonial-grid">
        {testimonials.map(({ name, role, quote }) => (
          <figure className="usp-feature-card usp-testimonial" key={name}>
            <blockquote>
              <p>“{quote}”</p>
            </blockquote>
            <figcaption>
              <strong>{name}</strong> · {role}
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
