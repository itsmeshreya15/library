const express = require("express");
const fs = require("fs/promises");
const path = require("path");
const crypto = require("crypto");

const app = express();
const BASE_PORT = Number(process.env.PORT) || 3000;
const hasFixedPort = Boolean(process.env.PORT);

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, "..", "data");
const DATA_FILE = path.join(DATA_DIR, "store.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

async function ensureStore() {
  try {
    await fs.access(DATA_FILE);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const initialData = { books: [], loans: [] };
    await fs.writeFile(DATA_FILE, JSON.stringify(initialData, null, 2), "utf-8");
  }
}

async function readStore() {
  await ensureStore();
  const raw = await fs.readFile(DATA_FILE, "utf-8");
  return JSON.parse(raw);
}

async function writeStore(data) {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

app.get("/api/books", async (_req, res) => {
  const store = await readStore();
  res.json(store.books);
});

app.get("/api/books/search", async (req, res) => {
  const query = String(req.query.q || "").trim().toLowerCase();
  const store = await readStore();

  if (!query) return res.json(store.books);

  const filtered = store.books.filter((book) => {
    return (
      book.title.toLowerCase().includes(query) ||
      book.author.toLowerCase().includes(query)
    );
  });

  res.json(filtered);
});

app.post("/api/books", async (req, res) => {
  const { title, author, totalCopies } = req.body;

  if (!title || !author || !totalCopies || Number(totalCopies) < 1) {
    return res.status(400).json({ message: "title, author and valid totalCopies are required." });
  }

  const store = await readStore();
  const newBook = {
    id: crypto.randomUUID(),
    title: String(title).trim(),
    author: String(author).trim(),
    totalCopies: Number(totalCopies),
    availableCopies: Number(totalCopies),
    createdAt: new Date().toISOString()
  };

  store.books.push(newBook);
  await writeStore(store);
  res.status(201).json(newBook);
});

app.put("/api/books/:id", async (req, res) => {
  const { id } = req.params;
  const { title, author, totalCopies } = req.body;
  const store = await readStore();
  const book = store.books.find((b) => b.id === id);

  if (!book) return res.status(404).json({ message: "Book not found." });
  if (!title || !author || !totalCopies || Number(totalCopies) < 1) {
    return res.status(400).json({ message: "title, author and valid totalCopies are required." });
  }

  const newTotal = Number(totalCopies);
  const borrowedCopies = book.totalCopies - book.availableCopies;
  if (newTotal < borrowedCopies) {
    return res.status(400).json({
      message: `totalCopies cannot be less than borrowed copies (${borrowedCopies}).`
    });
  }

  book.title = String(title).trim();
  book.author = String(author).trim();
  book.totalCopies = newTotal;
  book.availableCopies = newTotal - borrowedCopies;

  await writeStore(store);
  res.json(book);
});

app.delete("/api/books/:id", async (req, res) => {
  const { id } = req.params;
  const store = await readStore();
  const bookIndex = store.books.findIndex((b) => b.id === id);

  if (bookIndex === -1) return res.status(404).json({ message: "Book not found." });

  const hasActiveLoan = store.loans.some((loan) => loan.bookId === id && !loan.returnedAt);
  if (hasActiveLoan) {
    return res.status(400).json({ message: "Cannot delete book with active loans." });
  }

  const [deletedBook] = store.books.splice(bookIndex, 1);
  await writeStore(store);
  res.json({ message: "Book deleted successfully.", book: deletedBook });
});

app.get("/api/loans", async (_req, res) => {
  const store = await readStore();
  const activeLoans = store.loans.filter((loan) => !loan.returnedAt);
  res.json(activeLoans);
});

app.get("/api/loans/history", async (_req, res) => {
  const store = await readStore();
  const history = [...store.loans].sort(
    (a, b) => new Date(b.borrowedAt).getTime() - new Date(a.borrowedAt).getTime()
  );
  res.json(history);
});

app.post("/api/borrow", async (req, res) => {
  const { bookId, borrower, days = 14 } = req.body;
  if (!bookId || !borrower) {
    return res.status(400).json({ message: "bookId and borrower are required." });
  }

  const store = await readStore();
  const book = store.books.find((b) => b.id === bookId);

  if (!book) return res.status(404).json({ message: "Book not found." });
  if (book.availableCopies < 1) {
    return res.status(400).json({ message: "No copies available for this book." });
  }

  book.availableCopies -= 1;
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + Number(days));

  const loan = {
    id: crypto.randomUUID(),
    bookId: book.id,
    bookTitle: book.title,
    borrower: String(borrower).trim(),
    borrowedAt: new Date().toISOString(),
    dueDate: dueDate.toISOString(),
    returnedAt: null
  };

  store.loans.push(loan);
  await writeStore(store);
  res.status(201).json(loan);
});

app.post("/api/return", async (req, res) => {
  const { loanId } = req.body;
  if (!loanId) return res.status(400).json({ message: "loanId is required." });

  const store = await readStore();
  const loan = store.loans.find((l) => l.id === loanId);
  if (!loan) return res.status(404).json({ message: "Loan not found." });
  if (loan.returnedAt) return res.status(400).json({ message: "Book already returned." });

  const book = store.books.find((b) => b.id === loan.bookId);
  if (book) book.availableCopies += 1;

  loan.returnedAt = new Date().toISOString();
  await writeStore(store);
  res.json({ message: "Book returned successfully.", loan });
});

function startServer(port, attemptsLeft = 10) {
  const server = app.listen(port, "0.0.0.0", () => {
    const where = process.env.RENDER_EXTERNAL_URL || `http://localhost:${port}`;
    console.log(`Library Management System listening on port ${port}`);
    console.log(`Open: ${where}`);
  });

  server.on("error", (error) => {
    if (error.code === "EADDRINUSE" && !hasFixedPort && attemptsLeft > 0) {
      console.log(`Port ${port} is busy. Trying port ${port + 1}...`);
      startServer(port + 1, attemptsLeft - 1);
      return;
    }

    console.error("Server failed to start:", error.message);
    process.exit(1);
  });
}

startServer(BASE_PORT);
