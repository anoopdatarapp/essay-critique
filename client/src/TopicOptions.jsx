/** The three suggested topics from "Give me a topic". Picking one fills the topic box. */
export default function TopicOptions({ options, onChoose, onClose }) {
  return (
    <div className="topic-options" role="region" aria-label="Suggested topics">
      <div className="topic-options-head">
        <span>Pick a topic</span>
        <button type="button" className="link" onClick={onClose}>
          Close
        </button>
      </div>
      <ul>
        {options.map((option) => (
          <li key={option.angle}>
            <button
              type="button"
              className="topic-option"
              onClick={() => onChoose(option)}
              aria-label={`Use topic: ${option.question}`}
            >
              <span className="topic-option-angle">{option.label}</span>
              <span className="topic-option-question">{option.question}</span>
              <span className="topic-option-guidance">{option.guidance}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
