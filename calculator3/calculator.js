class Calculator {
    constructor() {
        this.currentValue = '0';
        this.previousValue = null;
        this.operation = null;
        this.shouldResetDisplay = false;
        
        this.currentValueElement = document.getElementById('currentValue');
        this.previousOperationElement = document.getElementById('previousOperation');
        
        this.updateDisplay();
    }

    updateDisplay() {
        this.currentValueElement.textContent = this.currentValue;
        
        if (this.operation && this.previousValue !== null) {
            this.previousOperationElement.textContent = `${this.previousValue} ${this.operation}`;
        } else {
            this.previousOperationElement.textContent = '';
        }
    }

    appendNumber(number) {
        if (this.shouldResetDisplay) {
            this.currentValue = number;
            this.shouldResetDisplay = false;
        } else {
            if (number === '.' && this.currentValue.includes('.')) return;
            
            if (this.currentValue === '0' && number !== '.') {
                this.currentValue = number;
            } else {
                this.currentValue += number;
            }
        }
        
        this.updateDisplay();
    }

    setOperation(op) {
        if (this.previousValue !== null && !this.shouldResetDisplay) {
            this.calculate();
        }
        
        this.previousValue = this.currentValue;
        this.operation = op;
        this.shouldResetDisplay = true;
        this.updateDisplay();
    }

    calculate() {
        if (this.previousValue === null || this.operation === null) return;
        
        const prev = parseFloat(this.previousValue);
        const current = parseFloat(this.currentValue);
        let result = 0;
        
        switch (this.operation) {
            case '+':
                result = prev + current;
                break;
            case '-':
                result = prev - current;
                break;
            case '×':
                result = prev * current;
                break;
            case '÷':
                if (current === 0) {
                    alert('نمی‌توان بر صفر تقسیم کرد!');
                    this.clear();
                    return;
                }
                result = prev / current;
                break;
        }
        
        // Round to avoid floating point issues
        result = Math.round(result * 100000000) / 100000000;
        
        this.currentValue = result.toString();
        this.previousValue = null;
        this.operation = null;
        this.shouldResetDisplay = true;
        this.updateDisplay();
    }

    clear() {
        this.currentValue = '0';
        this.previousValue = null;
        this.operation = null;
        this.shouldResetDisplay = false;
        this.updateDisplay();
    }

    backspace() {
        if (this.currentValue.length === 1 || this.shouldResetDisplay) {
            this.currentValue = '0';
            this.shouldResetDisplay = false;
        } else {
            this.currentValue = this.currentValue.slice(0, -1);
        }
        
        this.updateDisplay();
    }

    percentage() {
        const value = parseFloat(this.currentValue);
        this.currentValue = (value / 100).toString();
        this.updateDisplay();
    }

    toggleSign() {
        const value = parseFloat(this.currentValue);
        this.currentValue = (value * -1).toString();
        this.updateDisplay();
    }
}

// Initialize calculator
const calculator = new Calculator();

// Keyboard support
document.addEventListener('keydown', (e) => {
    // Numbers
    if (e.key >= '0' && e.key <= '9') {
        calculator.appendNumber(e.key);
    }
    
    // Decimal point
    if (e.key === '.' || e.key === '٫') {
        calculator.appendNumber('.');
    }
    
    // Operations
    if (e.key === '+') {
        calculator.setOperation('+');
    }
    if (e.key === '-') {
        calculator.setOperation('-');
    }
    if (e.key === '*') {
        calculator.setOperation('×');
    }
    if (e.key === '/') {
        e.preventDefault();
        calculator.setOperation('÷');
    }
    
    // Calculate
    if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        calculator.calculate();
    }
    
    // Clear
    if (e.key === 'Escape' || e.key === 'c' || e.key === 'C') {
        calculator.clear();
    }
    
    // Backspace
    if (e.key === 'Backspace') {
        e.preventDefault();
        calculator.backspace();
    }
    
    // Percentage
    if (e.key === '%') {
        calculator.percentage();
    }
});

// Add button press animation on click
document.querySelectorAll('.btn').forEach(button => {
    button.addEventListener('click', function() {
        this.style.transform = 'scale(0.95)';
        setTimeout(() => {
            this.style.transform = '';
        }, 100);
    });
});
