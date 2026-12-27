import { useState } from 'react';
import ErrorMessage from './ErrorMessage.jsx';

const EMPTY_FORM = { name: '', born: '' };

export default function AuthorPanel({ authors, onCreate, onDelete }) {
  const [values, setValues] = useState(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
  }

  async function run(action) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();
    const author = { name: values.name };
    if (values.born !== '') author.born = Number(values.born);

    run(async () => {
      await onCreate(author);
      setValues(EMPTY_FORM);
    });
  }

  return (
    <section className="authors">
      <h2>Authors</h2>

      <form className="controls" onSubmit={handleSubmit}>
        <input
          name="name"
          placeholder="Name"
          aria-label="Author name"
          value={values.name}
          onChange={handleChange}
          required
        />
        <input
          name="born"
          type="number"
          placeholder="Born (optional)"
          aria-label="Year of birth"
          value={values.born}
          onChange={handleChange}
        />
        <button type="submit" disabled={busy}>
          {busy ? 'Saving...' : 'Add author'}
        </button>
      </form>

      <ErrorMessage error={error} />

      <ul>
        {authors.map((author) => (
          <li key={author.id}>
            {author.name} {author.born && `(${author.born})`}{' '}
            <button
              type="button"
              onClick={() => run(() => onDelete(author.id))}
              disabled={busy}
              aria-label={`Delete ${author.name}`}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}