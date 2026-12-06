
// ========================================
// PERSONAL EXPENSE TRACKER
// DAY 1 TO DAY 30 + JAVA MYSQL BACKEND
// DAY 18 - BACKEND ERROR CONNECTION
// ========================================


// ========================================
// 1. DATA STORAGE
// ========================================

let incomes = JSON.parse(localStorage.getItem("incomes")) || [];
let expenses = JSON.parse(localStorage.getItem("expenses")) || [];

let editIndex = -1;
let editType = "";

let financeChart = null;
let categoryChart = null;

let monthlyBudget = Number(localStorage.getItem("monthlyBudget")) || 0;

let profile = JSON.parse(localStorage.getItem("profile")) || {
    name: "",
    currency: "INR"
};


// ========================================
// 2. BACKEND API CONNECTION
// ========================================

const API_URL = "http://localhost:8080/api/transactions";


// Read actual error messages from Spring Boot

async function getBackendErrorMessage(response) {

    const responseText = await response.text();

    if (!responseText) {
        return "Request failed with status " + response.status;
    }

    try {

        const errorData = JSON.parse(responseText);

        if (
            errorData &&
            typeof errorData === "object" &&
            !Array.isArray(errorData)
        ) {

            const messages = Object.entries(errorData).map(
                function([field, message]) {
                    return field + ": " + message;
                }
            );

            if (messages.length > 0) {
                return messages.join("\n");
            }
        }

        return errorData.message || errorData.error || responseText;

    } catch (error) {

        return responseText;

    }
}


// Load transactions from MySQL

async function loadTransactionsFromBackend(showError = true) {

    try {

        const response = await fetch(API_URL);

        if (!response.ok) {
            throw new Error("Unable to load transactions");
        }

        const data = await response.json();

        incomes = [];
        expenses = [];

        data.forEach(function(item) {

            let transaction = {
                id: item.id,
                name: item.description,
                amount: Number(item.amount),
                category: item.category,
                date: item.transactionDate
            };

            if (item.type.toLowerCase() === "income") {
                incomes.push(transaction);
            } else {
                expenses.push(transaction);
            }

        });

        saveData();

        updateDashboard();

        generateReportIfMonthSelected();

        return true;

    } catch (error) {

        console.error("Backend Error:", error);

        if (showError) {
            alert("Backend connection failed! Please start Spring Boot server.");
        }

        return false;

    }

}


// ========================================
// 3. CURRENCY FORMAT
// ========================================

function formatMoney(amount) {

    let currency = profile.currency || "INR";

    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency
    }).format(Number(amount) || 0);

}


// ========================================
// 4. SAVE DATA
// ========================================

function saveData() {

    localStorage.setItem("incomes", JSON.stringify(incomes));

    localStorage.setItem("expenses", JSON.stringify(expenses));

    localStorage.setItem("monthlyBudget", monthlyBudget);

    localStorage.setItem("profile", JSON.stringify(profile));

}


// ========================================
// 5. CATEGORY MANAGEMENT
// ========================================

function changeCategory() {

    let type = document.getElementById("transactionType").value;

    let categorySelect = document.getElementById("category");

    let categories = type === "income"
        ? ["Salary", "Pocket Money", "Scholarship", "Other"]
        : ["Food", "Travel", "Shopping", "Education", "Other"];

    categorySelect.innerHTML = "";

    categories.forEach(function(category) {

        let option = document.createElement("option");

        option.value = category;

        option.textContent = category;

        categorySelect.appendChild(option);

    });

}


// ========================================
// 6. ADD / UPDATE TRANSACTION
// ========================================

async function addTransaction() {

    let type = document.getElementById("transactionType").value;

    let category = document.getElementById("category").value;

    let name = document.getElementById("expenseName").value.trim();

    let amount = Number(document.getElementById("amount").value);

    let date = document.getElementById("transactionDate").value;


    // Backend will validate the transaction.
    // Do not stop here for blank description or invalid amount.


    let currentList = type === "income" ? incomes : expenses;

    let editingTransaction = null;

    if (editIndex !== -1) {

        editingTransaction = editType === "income"
            ? incomes[editIndex]
            : expenses[editIndex];

    }


    // DUPLICATE CHECK

    if (name !== "" && Number.isFinite(amount) && amount > 0 && date) {

        let duplicate = currentList.some(function(item) {

            if (
                editingTransaction &&
                item.id === editingTransaction.id
            ) {
                return false;
            }

            return (
                item.name.toLowerCase() === name.toLowerCase() &&
                item.category === category &&
                Number(item.amount) === amount &&
                item.date === date
            );

        });

        if (duplicate) {

            alert("Duplicate transaction!");

            return;

        }

    }


    // DATA TO SEND TO JAVA BACKEND

    let transactionData = {

        type: type === "income" ? "Income" : "Expense",

        category: category,

        description: name,

        amount: amount,

        transactionDate: date

    };


    try {

        let response;


        // UPDATE EXISTING TRANSACTION

        if (editingTransaction && editingTransaction.id) {

            response = await fetch(
                API_URL + "/" + editingTransaction.id,
                {
                    method: "PUT",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(transactionData)
                }
            );

        } else {

            // ADD NEW TRANSACTION

            response = await fetch(API_URL, {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(transactionData)

            });

        }


        // DAY 18: SHOW ACTUAL BACKEND VALIDATION ERRORS

        if (!response.ok) {

            const backendMessage = await getBackendErrorMessage(response);

            alert("Please correct these details:\n\n" + backendMessage);

            return;

        }


        // REFRESH DATA FROM MYSQL

        let success = await loadTransactionsFromBackend(false);

        if (!success) {

            throw new Error(
                "Transaction saved, but unable to refresh the transaction list."
            );

        }


        // RESET FORM

        document.getElementById("expenseName").value = "";

        document.getElementById("amount").value = "";

        document.getElementById("addBtn").textContent = "Add Transaction";

        editIndex = -1;

        editType = "";


        updateDashboard();

        updateBudgetDisplay();

        generateReportIfMonthSelected();


        alert(
            editingTransaction
                ? "Transaction updated successfully!"
                : "Transaction added successfully!"
        );


    } catch (error) {

        console.error("Transaction save error:", error);

        alert(
            "Unable to connect to the backend. Please check that Spring Boot is running on port 8080."
        );

    }

}


// ========================================
// 7. UPDATE DASHBOARD
// ========================================

function updateDashboard() {

    let totalIncome = incomes.reduce(function(total, item) {

        return total + Number(item.amount);

    }, 0);


    let totalExpense = expenses.reduce(function(total, item) {

        return total + Number(item.amount);

    }, 0);


    let balance = totalIncome - totalExpense;


    document.getElementById("income").textContent =
        formatMoney(totalIncome);


    document.getElementById("expense").textContent =
        formatMoney(totalExpense);


    document.getElementById("balance").textContent =
        formatMoney(balance);


    displayTransactions();

    updateBudgetDisplay();

}


// ========================================
// 8. DISPLAY TRANSACTIONS
// ========================================

function displayTransactions() {

    displayList(incomes, "incomeList", "income");

    displayList(expenses, "expenseList", "expense");

}


function displayList(list, elementId, type) {

    let container = document.getElementById(elementId);

    container.innerHTML = "";


    if (list.length === 0) {

        container.innerHTML = "<p>No transactions found.</p>";

        return;

    }


    list.forEach(function(item, index) {

        let div = document.createElement("div");

        div.className = "transaction-item";


        let name = document.createElement("strong");

        name.textContent = item.name;


        let details = document.createElement("p");

        details.textContent =
            formatMoney(item.amount) +
            " | " + item.category +
            " | " + item.date;


        let editButton = document.createElement("button");

        editButton.textContent = "Edit";

        editButton.onclick = function() {

            editTransaction(index, type);

        };


        let deleteButton = document.createElement("button");

        deleteButton.textContent = "Delete";

        deleteButton.onclick = function() {

            deleteTransaction(index, type);

        };


        div.appendChild(name);

        div.appendChild(details);

        div.appendChild(editButton);

        div.appendChild(deleteButton);


        container.appendChild(div);

    });

}


// ========================================
// 9. EDIT TRANSACTION
// ========================================

function editTransaction(index, type) {

    let transaction = type === "income"
        ? incomes[index]
        : expenses[index];


    document.getElementById("transactionType").value = type;

    changeCategory();


    document.getElementById("category").value = transaction.category;

    document.getElementById("expenseName").value = transaction.name;

    document.getElementById("amount").value = transaction.amount;

    document.getElementById("transactionDate").value = transaction.date;


    editIndex = index;

    editType = type;


    document.getElementById("addBtn").textContent = "Update Transaction";


    document.getElementById("transactions").scrollIntoView({
        behavior: "smooth"
    });

}


// ========================================
// 10. DELETE TRANSACTION
// ========================================

async function deleteTransaction(index, type) {

    let confirmDelete = confirm(
        "Do you want to delete this transaction?"
    );


    if (!confirmDelete) {
        return;
    }


    let transaction = type === "income"
        ? incomes[index]
        : expenses[index];


    if (!transaction || !transaction.id) {

        alert("Transaction ID missing. Please reload the application.");

        return;

    }


    try {

        let response = await fetch(
            API_URL + "/" + transaction.id,
            {
                method: "DELETE"
            }
        );


        if (!response.ok) {
            throw new Error("Delete failed");
        }


        editIndex = -1;

        editType = "";

        document.getElementById("addBtn").textContent = "Add Transaction";


        await loadTransactionsFromBackend(false);

        updateDashboard();

        generateReportIfMonthSelected();


        alert("Transaction deleted successfully!");


    } catch (error) {

        console.error(error);

        alert("Delete failed! Check backend server.");

    }

}


// ========================================
// 11. DELETE ALL TRANSACTIONS
// ========================================

async function deleteAllTransactions() {

    if (incomes.length === 0 && expenses.length === 0) {

        alert("No transactions available!");

        return;

    }


    let confirmDelete = confirm(
        "Are you sure you want to delete all transactions?"
    );


    if (!confirmDelete) {
        return;
    }


    try {

        let allTransactions = [...incomes, ...expenses];


        for (const item of allTransactions) {

            if (!item.id) {
                throw new Error("Transaction ID missing");
            }

            let response = await fetch(
                API_URL + "/" + item.id,
                {
                    method: "DELETE"
                }
            );


            if (!response.ok && response.status !== 404) {
                throw new Error("Unable to delete all transactions");
            }

        }


        incomes = [];

        expenses = [];

        editIndex = -1;

        editType = "";


        document.getElementById("addBtn").textContent =
            "Add Transaction";


        await loadTransactionsFromBackend(false);


        document.getElementById("monthlyIncome").textContent =
            "Monthly Income: " + formatMoney(0);


        document.getElementById("monthlyExpense").textContent =
            "Monthly Expense: " + formatMoney(0);


        document.getElementById("monthlySavings").textContent =
            "Monthly Savings: " + formatMoney(0);


        document.getElementById("categoryReport").innerHTML = "";


        if (financeChart) {

            financeChart.destroy();

            financeChart = null;

        }


        if (categoryChart) {

            categoryChart.destroy();

            categoryChart = null;

        }


        updateDashboard();

        alert("All transactions deleted successfully!");


    } catch (error) {

        console.error(error);

        await loadTransactionsFromBackend(false);

        alert("Some transactions could not be deleted. Please check backend.");

    }

}


// ========================================
// 12. MONTHLY REPORT
// ========================================

function generateReport() {

    let selectedMonth = document.getElementById("reportMonth").value;


    if (!selectedMonth) {

        alert("Please select a month!");

        return;

    }


    let monthlyIncomes = incomes.filter(function(item) {

        return item.date.startsWith(selectedMonth);

    });


    let monthlyExpenses = expenses.filter(function(item) {

        return item.date.startsWith(selectedMonth);

    });


    let totalMonthlyIncome = monthlyIncomes.reduce(function(total, item) {

        return total + Number(item.amount);

    }, 0);


    let totalMonthlyExpense = monthlyExpenses.reduce(function(total, item) {

        return total + Number(item.amount);

    }, 0);


    let savings = totalMonthlyIncome - totalMonthlyExpense;


    document.getElementById("monthlyIncome").textContent =
        "Monthly Income: " + formatMoney(totalMonthlyIncome);


    document.getElementById("monthlyExpense").textContent =
        "Monthly Expense: " + formatMoney(totalMonthlyExpense);


    document.getElementById("monthlySavings").textContent =
        "Monthly Savings: " + formatMoney(savings);


    // CATEGORY REPORT

    let categoryTotals = {};


    monthlyExpenses.forEach(function(item) {

        if (!categoryTotals[item.category]) {

            categoryTotals[item.category] = 0;

        }

        categoryTotals[item.category] += Number(item.amount);

    });


    let categoryReport = document.getElementById("categoryReport");

    categoryReport.innerHTML = "";


    for (let category in categoryTotals) {

        let p = document.createElement("p");

        p.textContent =
            category + ": " + formatMoney(categoryTotals[category]);

        categoryReport.appendChild(p);

    }


    if (Object.keys(categoryTotals).length === 0) {

        categoryReport.textContent = "No expenses in this month.";

    }


    updateCharts(
        totalMonthlyIncome,
        totalMonthlyExpense,
        categoryTotals
    );

}


function generateReportIfMonthSelected() {

    let month = document.getElementById("reportMonth").value;

    if (month) {

        generateReport();

    }

}


// ========================================
// 13. CHARTS
// ========================================

function updateCharts(income, expense, categories) {

    if (typeof Chart === "undefined") {

        console.error("Chart.js is not loaded.");

        return;

    }


    let financeCanvas = document.getElementById("financeChart");

    let categoryCanvas = document.getElementById("categoryChart");


    if (financeChart) {

        financeChart.destroy();

    }


    if (categoryChart) {

        categoryChart.destroy();

    }


    financeChart = new Chart(financeCanvas, {

        type: "bar",

        data: {

            labels: ["Income", "Expense"],

            datasets: [{

                label: "Amount",

                data: [income, expense]

            }]

        },

        options: {

            responsive: true,

            maintainAspectRatio: true

        }

    });


    let labels = Object.keys(categories);

    let values = Object.values(categories);


    if (labels.length > 0) {

        categoryChart = new Chart(categoryCanvas, {

            type: "doughnut",

            data: {

                labels: labels,

                datasets: [{

                    label: "Expenses",

                    data: values

                }]

            },

            options: {

                responsive: true

            }

        });

    }

}


// ========================================
// 14. SEARCH AND FILTER
// ========================================

function filterTransactions() {

    let searchText = document.getElementById("searchInput")
        .value.toLowerCase();


    let filterType = document.getElementById("filterType").value;

    let filterCategory = document.getElementById("filterCategory").value;


    let allTransactions = [];


    if (filterType === "all" || filterType === "income") {

        incomes.forEach(function(item, index) {

            allTransactions.push({

                ...item,

                type: "income",

                originalIndex: index

            });

        });

    }


    if (filterType === "all" || filterType === "expense") {

        expenses.forEach(function(item, index) {

            allTransactions.push({

                ...item,

                type: "expense",

                originalIndex: index

            });

        });

    }


    let filtered = allTransactions.filter(function(item) {

        let matchesSearch =
            item.name.toLowerCase().includes(searchText);


        let matchesCategory =
            filterCategory === "all" ||
            item.category === filterCategory;


        return matchesSearch && matchesCategory;

    });


    displayFilteredTransactions(filtered);

}


// ========================================
// 15. DISPLAY FILTERED TRANSACTIONS
// ========================================

function displayFilteredTransactions(list) {

    let incomeContainer = document.getElementById("incomeList");

    let expenseContainer = document.getElementById("expenseList");


    incomeContainer.innerHTML = "";

    expenseContainer.innerHTML = "";


    if (list.length === 0) {

        incomeContainer.innerHTML = "<p>No matching transactions found.</p>";

        return;

    }


    list.forEach(function(item) {

        let div = document.createElement("div");

        div.className = "transaction-item";


        let details = document.createElement("p");

        details.textContent =
            item.name +
            " | " + formatMoney(item.amount) +
            " | " + item.category +
            " | " + item.date;


        div.appendChild(details);


        if (item.type === "income") {

            incomeContainer.appendChild(div);

        } else {

            expenseContainer.appendChild(div);

        }

    });

}


// ========================================
// 16. CLEAR FILTERS
// ========================================

function clearFilters() {

    document.getElementById("searchInput").value = "";

    document.getElementById("filterType").value = "all";

    document.getElementById("filterCategory").value = "all";


    displayTransactions();

}


// ========================================
// 17. EXPORT CSV
// ========================================

function exportCSV() {

    let allTransactions = [];


    incomes.forEach(function(item) {

        allTransactions.push({

            type: "income",

            ...item

        });

    });


    expenses.forEach(function(item) {

        allTransactions.push({

            type: "expense",

            ...item

        });

    });


    if (allTransactions.length === 0) {

        alert("No transactions to export!");

        return;

    }


    let csv = "Type,Name,Amount,Category,Date\n";


    allTransactions.forEach(function(item) {

        let row = [

            item.type,

            item.name,

            item.amount,

            item.category,

            item.date

        ].map(function(value) {

            return '"' + String(value).replace(/"/g, '""') + '"';

        });


        csv += row.join(",") + "\n";

    });


    let blob = new Blob([csv], {

        type: "text/csv;charset=utf-8;"

    });


    let url = URL.createObjectURL(blob);

    let link = document.createElement("a");

    link.href = url;

    link.download = "expense_tracker.csv";


    document.body.appendChild(link);

    link.click();

    document.body.removeChild(link);

    URL.revokeObjectURL(url);

}


// ========================================
// 18. IMPORT CSV
// ========================================

function importCSV() {

    let fileInput = document.getElementById("csvFile");

    let file = fileInput.files[0];


    if (!file) {

        alert("Please select a CSV file!");

        return;

    }


    let reader = new FileReader();


    reader.onload = async function(event) {

        let lines = event.target.result.trim().split(/\r?\n/);

        let importedCount = 0;


        try {

            for (let i = 1; i < lines.length; i++) {

                let columns = lines[i].split(",").map(function(value) {

                    return value.trim().replace(/^"|"$/g, "").replace(/""/g, '"');

                });


                if (columns.length < 5) {
                    continue;
                }


                let type = columns[0].toLowerCase();


                let transaction = {

                    name: columns[1],

                    amount: Number(columns[2]),

                    category: columns[3],

                    date: columns[4]

                };


                if (

                    (type !== "income" && type !== "expense") ||

                    !transaction.name ||

                    !Number.isFinite(transaction.amount) ||

                    transaction.amount <= 0 ||

                    !/^\d{4}-\d{2}-\d{2}$/.test(transaction.date)

                ) {

                    continue;

                }


                let targetList = type === "income" ? incomes : expenses;


                let duplicate = targetList.some(function(item) {

                    return (

                        item.name.toLowerCase() === transaction.name.toLowerCase() &&

                        item.category === transaction.category &&

                        Number(item.amount) === transaction.amount &&

                        item.date === transaction.date

                    );

                });


                if (duplicate) {
                    continue;
                }


                let transactionData = {

                    type: type === "income" ? "Income" : "Expense",

                    category: transaction.category,

                    description: transaction.name,

                    amount: transaction.amount,

                    transactionDate: transaction.date

                };


                let response = await fetch(API_URL, {

                    method: "POST",

                    headers: {
                        "Content-Type": "application/json"
                    },

                    body: JSON.stringify(transactionData)

                });


                if (!response.ok) {

                    const message = await getBackendErrorMessage(response);

                    throw new Error(message);

                }


                // Prevent duplicates in the same CSV

                targetList.push(transaction);

                importedCount++;

            }


            await loadTransactionsFromBackend(false);

            saveData();

            updateDashboard();

            fileInput.value = "";


            alert(importedCount + " transactions imported successfully!");


        } catch (error) {

            console.error(error);

            await loadTransactionsFromBackend(false);

            alert(
                "CSV import stopped because of a backend error:\n\n" +
                error.message
            );

        }

    };


    reader.readAsText(file);

}


// ========================================
// 19. MONTHLY BUDGET
// ========================================

function setBudget() {

    let budgetInput = document.getElementById("budgetAmount");

    let amount = Number(budgetInput.value);


    if (!Number.isFinite(amount) || amount <= 0) {

        alert("Please enter a valid budget!");

        return;

    }


    monthlyBudget = amount;


    saveData();

    updateBudgetDisplay();


    budgetInput.value = "";


    alert("Monthly budget saved successfully!");

}


function updateBudgetDisplay() {

    let budgetDisplay = document.getElementById("budgetDisplay");

    let remainingBudget = document.getElementById("remainingBudget");

    let progressBar = document.getElementById("budgetProgressBar");

    let message = document.getElementById("budgetMessage");


    if (!budgetDisplay || !remainingBudget || !progressBar || !message) {

        return;

    }


    let selectedMonth = new Date().toISOString().slice(0, 7);


    let currentMonthExpenses = expenses.filter(function(item) {

        return item.date.startsWith(selectedMonth);

    });


    let total = currentMonthExpenses.reduce(function(sum, item) {

        return sum + Number(item.amount);

    }, 0);


    let remaining = monthlyBudget - total;


    budgetDisplay.textContent =
        "Monthly Budget: " + formatMoney(monthlyBudget);


    remainingBudget.textContent =
        "Remaining Budget: " + formatMoney(remaining);


    let percentage = monthlyBudget > 0
        ? (total / monthlyBudget) * 100
        : 0;


    progressBar.style.width = Math.min(percentage, 100) + "%";


    if (monthlyBudget === 0) {

        message.textContent = "Please set your monthly budget.";

    } else if (remaining < 0) {

        message.textContent = "Warning! You have exceeded your budget.";

    } else {

        message.textContent = "Good! You are within your budget.";

    }

}


// ========================================
// 20. REGISTRATION
// ========================================

function registerUser() {

    let name = document.getElementById("registerName").value.trim();

    let email = document.getElementById("registerEmail").value.trim();

    let password = document.getElementById("registerPassword").value;


    if (!name || !email || !password) {

        alert("Please fill all registration details!");

        return;

    }


    if (password.length < 6) {

        alert("Password must contain at least 6 characters.");

        return;

    }


    alert("Registration form validated. Secure backend registration is not connected yet.");

}


// ========================================
// 21. LOGIN
// ========================================

function loginUser() {

    let email = document.getElementById("loginEmail").value.trim();

    let password = document.getElementById("loginPassword").value;


    if (!email || !password) {

        alert("Please enter email and password!");

        return;

    }


    alert("Login UI validated. Real authentication requires the backend.");

}


// ========================================
// 22. PROFILE AND SETTINGS
// ========================================

function saveSettings() {

    let name = document.getElementById("profileName").value.trim();

    let currency = document.getElementById("currency").value;


    profile.name = name;

    profile.currency = currency;


    saveData();

    updateDashboard();

    generateReportIfMonthSelected();


    alert("Settings saved successfully!");

}


function loadSettings() {

    document.getElementById("profileName").value = profile.name || "";

    document.getElementById("currency").value = profile.currency || "INR";

}


// ========================================
// 23. INITIAL SETUP
// ========================================

async function initializeApp() {

    changeCategory();

    loadSettings();

    updateDashboard();

    await loadTransactionsFromBackend();

    updateBudgetDisplay();

}


// RUN APPLICATION

initializeApp();
