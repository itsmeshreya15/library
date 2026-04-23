const bookForm = document.getElementById("book-form");
const borrowForm = document.getElementById("borrow-form");
const bookList = document.getElementById("book-list");
const loanList = document.getElementById("loan-list");
const historyList = document.getElementById("history-list");
const bookSelect = document.getElementById("book-select");
const searchInput = document.getElementById("search-input");
const messageBox = document.getElementById("message");

function showMessage(message, isError = false) {
  messageBox.textContent = message;
  messageBox.style.color = isError ? "#b91c1c" : "#047857";
}

async function fetchBooks() {
  const res = await fetch("/api/books");
  return res.json();
}

async function fetchLoans() {
  const res = await fetch("/api/loans");
  return res.json();
}

async function fetchLoanHistory() {
  const res = await fetch("/api/loans/history");
  return res.json();
}

async function fetchSearchedBooks(query) {
  const url = `/api/books/search?q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  return res.json();
}

function renderBooks(books) {
  bookList.innerHTML = "";
  bookSelect.innerHTML = "";

  if (books.length === 0) {
    bookList.innerHTML = "<li>No books added yet.</li>";
    bookSelect.innerHTML = "<option value=''>No books available</option>";
    return;
  }

  books.forEach((book) => {
    const li = document.createElement("li");
    const info = document.createElement("span");
    info.textContent = `${book.title} by ${book.author} (Available: ${book.availableCopies}/${book.totalCopies})`;

    const editBtn = document.createElement("button");
    editBtn.textContent = "Edit";
    editBtn.className = "inline-btn";
    editBtn.onclick = async () => {
      const newTitle = prompt("Update title:", book.title);
      if (!newTitle) return;
      const newAuthor = prompt("Update author:", book.author);
      if (!newAuthor) return;
      const newCopies = prompt("Update total copies:", String(book.totalCopies));
      if (!newCopies) return;

      const res = await fetch(`/api/books/${book.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          author: newAuthor.trim(),
          totalCopies: Number(newCopies)
        })
      });

      if (!res.ok) {
        const err = await res.json();
        showMessage(err.message || "Failed to update book.", true);
        return;
      }

      showMessage("Book updated successfully.");
      await loadData();
    };

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.className = "inline-btn danger";
    deleteBtn.onclick = async () => {
      const confirmed = confirm(`Delete "${book.title}"?`);
      if (!confirmed) return;

      const res = await fetch(`/api/books/${book.id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json();
        showMessage(err.message || "Failed to delete book.", true);
        return;
      }

      showMessage("Book deleted.");
      await loadData();
    };

    li.appendChild(info);
    li.appendChild(editBtn);
    li.appendChild(deleteBtn);
    bookList.appendChild(li);

    const option = document.createElement("option");
    option.value = book.id;
    option.textContent = `${book.title} (${book.availableCopies} available)`;
    bookSelect.appendChild(option);
  });
}

function renderLoans(loans) {
  loanList.innerHTML = "";
  if (loans.length === 0) {
    loanList.innerHTML = "<li>No active loans.</li>";
    return;
  }

  loans.forEach((loan) => {
    const li = document.createElement("li");
    const overdue = new Date(loan.dueDate).getTime() < Date.now();
    li.textContent = `${loan.bookTitle} borrowed by ${loan.borrower} (Due: ${new Date(
      loan.dueDate
    ).toLocaleDateString()})`;
    if (overdue) li.className = "overdue";

    const btn = document.createElement("button");
    btn.textContent = "Return";
    btn.style.marginLeft = "10px";
    btn.onclick = async () => {
      const res = await fetch("/api/return", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loanId: loan.id })
      });

      if (!res.ok) {
        const err = await res.json();
        showMessage(err.message || "Failed to return book.", true);
        return;
      }

      showMessage("Book returned successfully.");
      await loadData();
    };

    li.appendChild(btn);
    loanList.appendChild(li);
  });
}

function renderHistory(loans) {
  historyList.innerHTML = "";

  if (loans.length === 0) {
    historyList.innerHTML = "<li>No loan history yet.</li>";
    return;
  }

  loans.slice(0, 10).forEach((loan) => {
    const li = document.createElement("li");
    const status = loan.returnedAt ? "Returned" : "Active";
    li.textContent = `${loan.bookTitle} - ${loan.borrower} (${status})`;
    historyList.appendChild(li);
  });
}

async function loadData() {
  const [books, loans, history] = await Promise.all([fetchBooks(), fetchLoans(), fetchLoanHistory()]);
  const query = searchInput.value.trim();
  const visibleBooks = query ? books.filter(
    (book) =>
      book.title.toLowerCase().includes(query.toLowerCase()) ||
      book.author.toLowerCase().includes(query.toLowerCase())
  ) : books;
  renderBooks(visibleBooks);
  renderLoans(loans);
  renderHistory(history);
}

bookForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const title = document.getElementById("title").value.trim();
  const author = document.getElementById("author").value.trim();
  const totalCopies = Number(document.getElementById("copies").value);

  const res = await fetch("/api/books", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, author, totalCopies })
  });

  if (!res.ok) {
    const err = await res.json();
    showMessage(err.message || "Failed to add book.", true);
    return;
  }

  bookForm.reset();
  showMessage("Book added successfully.");
  await loadData();
});

borrowForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const bookId = bookSelect.value;
  const borrower = document.getElementById("borrower").value.trim();
  const days = Number(document.getElementById("days").value) || 14;

  const res = await fetch("/api/borrow", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bookId, borrower, days })
  });

  if (!res.ok) {
    const err = await res.json();
    showMessage(err.message || "Borrow failed.", true);
    return;
  }

  borrowForm.reset();
  showMessage("Book borrowed successfully.");
  await loadData();
});

searchInput.addEventListener("input", async () => {
  const query = searchInput.value.trim();
  if (!query) {
    await loadData();
    return;
  }
  const books = await fetchSearchedBooks(query);
  renderBooks(books);
});

loadData().catch(() => showMessage("Unable to load data.", true));
