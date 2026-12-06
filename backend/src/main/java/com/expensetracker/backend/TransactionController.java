
package com.expensetracker.backend;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import jakarta.validation.Valid;
import java.util.List;

@RestController
@RequestMapping("/api/transactions")
@CrossOrigin(origins = "*")
public class TransactionController {

    private final TransactionRepository transactionRepository;

    public TransactionController(TransactionRepository transactionRepository) {
        this.transactionRepository = transactionRepository;
    }

    // GET: All transactions
    @GetMapping
    public List<Transaction> getAllTransactions() {
        return transactionRepository.findAll();
    }

    // POST: Add transaction with validation
    @PostMapping
    public Transaction addTransaction(
            @Valid @RequestBody Transaction transaction) {
        return transactionRepository.save(transaction);
    }

    // PUT: Update transaction with validation
    @PutMapping("/{id}")
    public ResponseEntity<Transaction> updateTransaction(
            @PathVariable Long id,
            @Valid @RequestBody Transaction updatedTransaction) {

        return transactionRepository.findById(id)
                .map(existing -> {
                    existing.setType(updatedTransaction.getType());
                    existing.setCategory(updatedTransaction.getCategory());
                    existing.setDescription(updatedTransaction.getDescription());
                    existing.setAmount(updatedTransaction.getAmount());
                    existing.setTransactionDate(updatedTransaction.getTransactionDate());

                    return ResponseEntity.ok(
                            transactionRepository.save(existing));
                })
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    // DELETE: Delete transaction
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteTransaction(@PathVariable Long id) {

        if (!transactionRepository.existsById(id)) {
            return ResponseEntity.notFound().build();
        }

        transactionRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}
