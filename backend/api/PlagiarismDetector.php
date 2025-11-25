<?php

class PlagiarismDetector {
    // Default configuration
    private static $defaultConfig = [
        'n_gram_size' => 4,          // Default n-gram size
        'similarity_threshold' => 0.7, // 70% similarity threshold for flagging
        'min_tokens' => 10,          // Minimum number of tokens to consider for comparison
    ];
    
    // Current configuration
    private static $config = [];
    
    // Token types
    public const T_KEYWORD = 'T_KEYWORD';
    public const T_IDENTIFIER = 'T_IDENTIFIER';
    public const T_OPERATOR = 'T_OPERATOR';
    public const T_LITERAL = 'T_LITERAL';
    public const T_PUNCTUATION = 'T_PUNCTUATION';
    public const T_WHITESPACE = 'T_WHITESPACE';
    public const T_OTHER = 'T_OTHER';

    // Common programming language keywords
    private static $keywords = [
        // PHP keywords
        'abstract', 'and', 'array', 'as', 'break', 'callable', 'case', 'catch',
        'class', 'clone', 'const', 'continue', 'declare', 'default', 'die', 'do',
        'echo', 'else', 'elseif', 'empty', 'enddeclare', 'endfor', 'endforeach',
        'endif', 'endswitch', 'endwhile', 'eval', 'exit', 'extends', 'final',
        'finally', 'fn', 'for', 'foreach', 'function', 'global', 'goto', 'if',
        'implements', 'include', 'include_once', 'instanceof', 'insteadof',
        'interface', 'isset', 'list', 'namespace', 'new', 'or', 'print',
        'private', 'protected', 'public', 'require', 'require_once', 'return',
        'static', 'switch', 'throw', 'trait', 'try', 'unset', 'use', 'var',
        'while', 'xor', 'yield',
        
        // Common in other languages (Java, C, C++, etc.)
        'int', 'float', 'double', 'char', 'string', 'bool', 'boolean', 'void',
        'long', 'short', 'byte', 'true', 'false', 'null', 'this', 'super',
        'import', 'package', 'synchronized', 'volatile', 'transient', 'throws',
        'enum', 'assert', 'strictfp', 'native', 'strictfp', 'transient'
    ];

    // Common operators
    private static $operators = [
        // Arithmetic
        '+', '-', '*', '/', '%', '**', '++', '--',
        // Assignment
        '=', '+=', '-=', '*=', '/=', '%=', '**=',
        // Comparison
        '==', '===', '!=', '!==', '<', '>', '<=', '>=', '<=>',
        // Logical
        '&&', '||', '!', 'and', 'or', 'xor',
        // Bitwise
        '&', '|', '^', '~', '<<', '>>',
        // String
        '.', '.=',
        // Type
        'instanceof',
        // Error Control
        '@',
        // Execution
        '->', '=>', '::', '??', '?', ':'
    ];

    // Punctuation marks
    private static $punctuation = [
        '(', ')', '{', '}', '[', ']', ',', ';', ':', '...', '\'', '"', '`'
    ];

    /**
     * Cleans the source code by removing comments and normalizing whitespace
     * 
     * @param string $sourceCode The source code to clean
     * @return string The cleaned source code
     */
    public static function cleanSourceCode(string $sourceCode): string {
        // Remove single-line comments (//...)
        $cleaned = preg_replace('/\/\/.*$/m', ' ', $sourceCode);
        
        // Remove multi-line comments (/* ... */)
        $cleaned = preg_replace('/\/\*[\s\S]*?\*\//', ' ', $cleaned);

        // Normalize line endings
        $cleaned = str_replace(["\r\n", "\r"], "\n", $cleaned);

        // For C / Java style programs, try to keep only the body of main(...){ ... }
        $mainPattern = '/(public\s+static\s+void\s+main\s*\([^)]*\)\s*\{)|(\b(int|void)\s+main\s*\([^)]*\)\s*\{)/i';
        $extractedBody = null;
        if (preg_match($mainPattern, $cleaned, $matches, PREG_OFFSET_CAPTURE)) {
            $startPos = $matches[0][1];
            $bracePos = strpos($cleaned, '{', $startPos);
            if ($bracePos !== false) {
                $depth = 0;
                $len = strlen($cleaned);
                for ($i = $bracePos; $i < $len; $i++) {
                    $ch = $cleaned[$i];
                    if ($ch === '{') { $depth++; }
                    elseif ($ch === '}') {
                        $depth--;
                        if ($depth === 0) {
                            $extractedBody = substr($cleaned, $bracePos + 1, $i - $bracePos - 1);
                            break;
                        }
                    }
                }
            }
        }

        // If main was not found, conservatively try to extract the first function/method body
        if ($extractedBody === null) {
            // Match patterns like: <ret> <name>(...) { ... }
            $funcPattern = '/\b([a-zA-Z_][a-zA-Z0-9_<>,\s\*\[\]]*)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\([^)]*\)\s*\{/m';
            if (preg_match($funcPattern, $cleaned, $m, PREG_OFFSET_CAPTURE)) {
                $startPos = $m[0][1];
                $bracePos = strpos($cleaned, '{', $startPos);
                if ($bracePos !== false) {
                    $depth = 0;
                    $len = strlen($cleaned);
                    for ($i = $bracePos; $i < $len; $i++) {
                        $ch = $cleaned[$i];
                        if ($ch === '{') { $depth++; }
                        elseif ($ch === '}') {
                            $depth--;
                            if ($depth === 0) {
                                $extractedBody = substr($cleaned, $bracePos + 1, $i - $bracePos - 1);
                                break;
                            }
                        }
                    }
                }
            }
        }

        if ($extractedBody !== null) {
            $cleaned = $extractedBody;
        }

        // Split into lines so we can drop language boilerplate more safely
        $lines = preg_split('/\n/', $cleaned);
        if ($lines === false) { $lines = [$cleaned]; }

        $filteredLines = [];
        foreach ($lines as $line) {
            $trim = trim($line);
            if ($trim === '') { continue; }

            // --- Java boilerplate to ignore in similarity/correctness ---
            if (preg_match('/^import\s+java\.[^;]*;$/i', $trim)) { continue; }
            if (preg_match('/^import\s+javax\.[^;]*;$/i', $trim)) { continue; }
            if (preg_match('/^package\s+[^;]+;$/i', $trim)) { continue; }
            if (preg_match('/^public\s+class\s+Main\b/i', $trim)) { continue; }
            if (preg_match('/^class\s+Main\b/i', $trim)) { continue; }
            if (preg_match('/^public\s+static\s+void\s+main\s*\(/i', $trim)) { continue; }

            // Ignore logging/printing scaffolding
            if (preg_match('/^System\.(out|err)\.(print|println|printf)\s*\(.*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^Console\.(write|writeline)\s*\(.*\)\s*;$/i', $trim)) { continue; }

            // --- C / C++ boilerplate ---
            if (preg_match('/^#include\s*<[^>]+>$/', $trim)) { continue; }
            if (preg_match('/^using\s+namespace\s+std\s*;$/', $trim)) { continue; }
            if (preg_match('/^(int|void)\s+main\s*\(/', $trim)) { continue; }

            // Ignore C/C++ I/O scaffolding
            if (preg_match('/^printf\s*\(.*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^(std::)?cout\s*<<.*;$/', $trim)) { continue; }
            if (preg_match('/^(std::)?cerr\s*<<.*;$/', $trim)) { continue; }
            if (preg_match('/^scanf\s*\(.*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^(std::)?cin\s*>>.*;$/', $trim)) { continue; }

            // Ignore Java input scaffolding
            if (preg_match('/^Scanner\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*new\s+Scanner\s*\(\s*System\.in\s*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*new\s+Scanner\s*\(\s*System\.in\s*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*\s*\.next(Int|Long|Double|Float|Line)?\s*\(\s*\)\s*;$/', $trim)) { continue; }
            // Declarations or assignments reading from Scanner (e.g., int n = sc.nextInt();  n = sc.nextInt();)
            if (preg_match('/^(final\s+)?[a-zA-Z_][a-zA-Z0-9_<>\[\]\s]*\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\.next(Int|Long|Double|Float|Line)?\s*\(\s*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*[a-zA-Z_][a-zA-Z0-9_]*\s*\.next(Int|Long|Double|Float|Line)?\s*\(\s*\)\s*;$/', $trim)) { continue; }
            // BufferedReader setup and reads
            if (preg_match('/^BufferedReader\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*new\s+BufferedReader\s*\(\s*new\s+InputStreamReader\s*\(\s*System\.in\s*\)\s*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^(String\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*)?[a-zA-Z_][a-zA-Z0-9_]*\s*\.readLine\s*\(\s*\)\s*;$/', $trim)) { continue; }
            // Close calls on IO helpers
            if (preg_match('/^[a-zA-Z_][a-zA-Z0-9_]*\s*\.close\s*\(\s*\)\s*;$/', $trim)) { continue; }
            if (preg_match('/^BufferedReader\s+[a-zA-Z_][a-zA-Z0-9_]*\s*=\s*new\s+BufferedReader\s*\(\s*new\s+InputStreamReader\s*\(\s*System\.in\s*\)\s*\)\s*;$/', $trim)) { continue; }

            // Ignore brace-only or structural lines
            if (preg_match('/^\{\s*\}?$/', $trim)) { continue; }
            if (preg_match('/^\}\s*;?$/', $trim)) { continue; }

            $filteredLines[] = $trim;
        }

        $cleaned = implode("\n", $filteredLines);

        // Remove whitespace at the beginning and end of lines
        $cleaned = preg_replace('/^[ \t]*|[ \t]*$/m', ' ', $cleaned);
        
        // Replace multiple spaces with a single space
        $cleaned = preg_replace('/ +/', ' ', $cleaned);
        
        // Replace multiple newlines with a single newline
        $cleaned = preg_replace('/\n+/', "\n", $cleaned);
        
        // Trim the final result
        return trim($cleaned);
    }

    /**
     * Tokenize the source code into meaningful tokens
     * 
     * @param string $sourceCode The source code to tokenize
     * @return array Array of tokens with type and value
     */
    public static function tokenize(string $sourceCode): array {
        $tokens = [];
        $position = 0;
        $length = strlen($sourceCode);
        
        while ($position < $length) {
            // Skip whitespace
            if (preg_match('/\s/', $sourceCode[$position])) {
                $position++;
                continue;
            }
            
            // Check for multi-character operators first
            $matched = false;
            foreach (self::$operators as $op) {
                $opLength = strlen($op);
                if (substr($sourceCode, $position, $opLength) === $op) {
                    $tokens[] = [
                        'type' => self::T_OPERATOR,
                        'value' => $op
                    ];
                    $position += $opLength;
                    $matched = true;
                    break;
                }
            }
            if ($matched) continue;
            
            // Check for punctuation
            foreach (self::$punctuation as $punct) {
                $punctLength = strlen($punct);
                if (substr($sourceCode, $position, $punctLength) === $punct) {
                    $tokens[] = [
                        'type' => self::T_PUNCTUATION,
                        'value' => $punct
                    ];
                    $position += $punctLength;
                    $matched = true;
                    break;
                }
            }
            if ($matched) continue;
            
            // Match numbers (integers and floats)
            if (preg_match('/^[0-9]+\.?[0-9]*/', substr($sourceCode, $position), $matches)) {
                $tokens[] = [
                    'type' => self::T_LITERAL,
                    'value' => $matches[0]
                ];
                $position += strlen($matches[0]);
                continue;
            }
            
            // Match strings (single and double quoted)
            if (preg_match('/^(["\'])(?:(?!\\\1|\1)[^\\]|\\.)*\1/s', substr($sourceCode, $position), $matches)) {
                $tokens[] = [
                    'type' => self::T_LITERAL,
                    'value' => 'STRING_LITERAL' // Normalize all strings
                ];
                $position += strlen($matches[0]);
                continue;
            }
            
            // Match identifiers and keywords
            if (preg_match('/^[a-zA-Z_\x7f-\xff][a-zA-Z0-9_\x7f-\xff]*/', substr($sourceCode, $position), $matches)) {
                $value = $matches[0];
                $type = in_array(strtolower($value), array_map('strtolower', self::$keywords)) 
                    ? self::T_KEYWORD 
                    : self::T_IDENTIFIER;
                
                $tokens[] = [
                    'type' => $type,
                    'value' => $type === self::T_KEYWORD ? strtolower($value) : 'VAR' // Normalize variables
                ];
                $position += strlen($value);
                continue;
            }
            
            // If we get here, it's an unrecognized character
            $tokens[] = [
                'type' => self::T_OTHER,
                'value' => $sourceCode[$position]
            ];
            $position++;
        }
        
        return $tokens;
    }
    
    /**
     * Convert tokens to a string representation for debugging
     * 
     * @param array $tokens Tokens to convert
     * @return string String representation of tokens
     */
    public static function tokensToString(array $tokens): string {
        $result = "";
        foreach ($tokens as $token) {
            $result .= "[{$token['type']}: {$token['value']}] ";
        }
        return trim($result);
    }
    
    /**
     * Test function to demonstrate the tokenization functionality
     * 
     * @param string $testCode The code to test
     */
    /**
     * Generate n-grams from an array of tokens
     * 
     * @param array $tokens Array of tokens
     * @param int $n Size of the n-grams (default: 3)
     * @return array Array of n-gram strings
     */
    public static function generateNGrams(array $tokens, int $n = 3): array {
        $ngrams = [];
        $count = count($tokens);
        
        // If we don't have enough tokens for even one n-gram, return an empty array
        if ($count < $n) {
            return [];
        }
        
        // Generate n-grams
        for ($i = 0; $i <= $count - $n; $i++) {
            $ngram = [];
            for ($j = 0; $j < $n; $j++) {
                $ngram[] = $tokens[$i + $j]['value'];
            }
            $ngrams[] = implode(' ', $ngram);
        }
        
        return $ngrams;
    }
    
    /**
     * Calculate Jaccard similarity between two sets of n-grams
     * 
     * @param array $ngramsA First set of n-grams
     * @param array $ngramsB Second set of n-grams
     * @return float Jaccard similarity score between 0 and 1
     */
    public static function calculateJaccardSimilarity(array $ngramsA, array $ngramsB): float {
        if (empty($ngramsA) && empty($ngramsB)) {
            return 1.0; // Both are empty, consider them identical
        }
        
        $setA = array_flip($ngramsA);
        $setB = array_flip($ngramsB);
        
        $intersection = 0;
        foreach ($setA as $ngram => $_) {
            if (isset($setB[$ngram])) {
                $intersection++;
            }
        }
        
        $union = count($setA) + count($setB) - $intersection;
        
        return $union > 0 ? $intersection / $union : 0.0;
    }
    
    /**
     * Compare two source code strings for similarity
     * 
     * @param string $code1 First source code
     * @param string $code2 Second source code
     * @param int $nGramSize Size of n-grams to use (default: 3)
     * @return array [similarity, tokens1, tokens2, ngrams1, ngrams2]
     */
    /**
     * Set configuration options
     * 
     * @param array $options Configuration options to set
     * @return array The current configuration
     */
    public static function config(array $options = []): array {
        self::$config = array_merge(self::$defaultConfig, $options);
        return self::$config;
    }
    
    /**
     * Check if the similarity score indicates potential plagiarism
     * 
     * @param float $similarity The similarity score (0-1)
     * @return bool True if potential plagiarism is detected
     */
    public static function isPotentialPlagiarism(float $similarity): bool {
        return $similarity >= self::$config['similarity_threshold'];
    }
    
    /**
     * Get a human-readable description of the similarity level
     * 
     * @param float $similarity The similarity score (0-1)
     * @return string Description of the similarity level
     */
    public static function getSimilarityLevel(float $similarity): string {
        if ($similarity >= 0.9) return 'Very High';
        if ($similarity >= 0.7) return 'High';
        if ($similarity >= 0.5) return 'Moderate';
        if ($similarity >= 0.3) return 'Low';
        return 'Very Low';
    }
    
    public static function compareCode(string $code1, string $code2, ?int $nGramSize = null): array {
        // Use configured n-gram size if not specified
        $nGramSize = $nGramSize ?? self::$config['n_gram_size'];
        
        // Clean and tokenize both code snippets
        $tokens1 = self::tokenize(self::cleanSourceCode($code1));
        $tokens2 = self::tokenize(self::cleanSourceCode($code2));
        
        // Check if we have enough tokens
        $tokenCount1 = count($tokens1);
        $tokenCount2 = count($tokens2);
        $minTokens = self::$config['min_tokens'];
        
        if ($tokenCount1 < $minTokens || $tokenCount2 < $minTokens) {
            return [
                'similarity' => 0.0,
                'is_plagiarism' => false,
                'tokens1' => $tokens1,
                'tokens2' => $tokens2,
                'ngrams1' => [],
                'ngrams2' => [],
                'warning' => $tokenCount1 < $minTokens && $tokenCount2 < $minTokens 
                    ? "Both code snippets are too short (min $minTokens tokens required)"
                    : "One of the code snippets is too short (min $minTokens tokens required)"
            ];
        }
        
        // Generate n-grams
        $ngrams1 = self::generateNGrams($tokens1, $nGramSize);
        $ngrams2 = self::generateNGrams($tokens2, $nGramSize);
        
        // Calculate Jaccard similarity
        $similarity = self::calculateJaccardSimilarity($ngrams1, $ngrams2);
        
        $isPlagiarism = self::isPotentialPlagiarism($similarity);
        $similarityLevel = self::getSimilarityLevel($similarity);
        
        return [
            'similarity' => $similarity,
            'similarity_percent' => round($similarity * 100, 2),
            'similarity_level' => $similarityLevel,
            'is_plagiarism' => $isPlagiarism,
            'tokens1' => $tokens1,
            'tokens2' => $tokens2,
            'ngrams1' => $ngrams1,
            'ngrams2' => $ngrams2,
            'config' => [
                'n_gram_size' => $nGramSize,
                'similarity_threshold' => self::$config['similarity_threshold'],
                'min_tokens' => self::$config['min_tokens']
            ]
        ];
    }
    
    /**
     * Test function to demonstrate the tokenization functionality
     * 
     * @param string $testCode The code to test
     * @param string|null $compareCode Optional second code to compare against
     */
    public static function testTokenization(string $testCode, ?string $compareCode = null): void {
        $cleanedCode = self::cleanSourceCode($testCode);
        $tokens = self::tokenize($cleanedCode);
        
        echo "Original code 1:\n";
        echo "----------------------------------------\n";
        echo $testCode . "\n\n";
        
        echo "Cleaned code 1:\n";
        echo "----------------------------------------\n";
        echo $cleanedCode . "\n\n";
        
        echo "Tokens 1:\n";
        echo "----------------------------------------\n";
        echo self::tokensToString($tokens) . "\n\n";
        
        // If a second code is provided, compare them
        if ($compareCode !== null) {
            echo "Original code 2:\n";
            echo "----------------------------------------\n";
            echo $compareCode . "\n\n";
            
            $result = self::compareCode($testCode, $compareCode);
            
            echo "Jaccard Similarity: {$result['similarity_percent']}% ({$result['similarity_level']})\n";
            echo "Potential Plagiarism: " . ($result['is_plagiarism'] ? 'YES' : 'NO') . "\n\n";
            
            if (isset($result['warning'])) {
                echo "Warning: {$result['warning']}\n\n";
            }
            
            echo "N-grams 1 (first 10):\n";
            echo "----------------------------------------\n";
            echo implode("\n", array_slice($result['ngrams1'], 0, 10)) . "\n...\n\n";
            
            echo "N-grams 2 (first 10):\n";
            echo "----------------------------------------\n";
            echo implode("\n", array_slice($result['ngrams2'], 0, 10)) . "\n...\n";
        }
    }
}

// Example usage:
if (php_sapi_name() === 'cli' && basename($_SERVER['PHP_SELF']) === basename(__FILE__)) {
    // Configure the detector
    PlagiarismDetector::config([
        'n_gram_size' => 4,          // Use 4-grams
        'similarity_threshold' => 0.7, // 70% similarity threshold
        'min_tokens' => 5,           // Minimum tokens for comparison (lowered for example)
    ]);
    
    // Get current config
    $config = PlagiarismDetector::config();
    echo "=== Plagiarism Detector Configuration ===\n";
    echo "N-gram size: {$config['n_gram_size']}\n";
    echo "Similarity threshold: " . ($config['similarity_threshold'] * 100) . "%\n";
    echo "Minimum tokens: {$config['min_tokens']}\n\n";
    $testCode1 = <<<'EOT'
    // This is a test function
    function add($a, $b) {
        /* This is a multi-line
           comment that should be removed */
        $sum = $a + $b;  // Add the numbers
        
        
        return $sum;  // Return the result
    }
    EOT;

    // A slightly modified version of the same function
    $testCode2 = <<<'EOT'
    // Function to add two numbers
    function add_numbers($x, $y) {
        // Calculate the sum
        $result = $x + $y;
        
        // Return the computed value
        return $result;
    }
    EOT;

    // A completely different function
    $testCode3 = <<<'EOT'
    function multiply($a, $b) {
        $product = 0;
        for ($i = 0; $i < $b; $i++) {
            $product += $a;
        }
        return $product;
    }
    EOT;

    echo "=== Comparing Similar Functions ===\n";
    PlagiarismDetector::testTokenization($testCode1, $testCode2);

    echo "\n=== Comparing Different Functions ===\n";
    PlagiarismDetector::testTokenization($testCode1, $testCode3);
    
    // Test with a very short code snippet
    $shortCode = 'function test() { return 1; }';
    $result = PlagiarismDetector::compareCode($testCode1, $shortCode);
    
    echo "\n=== Testing Short Code Detection ===\n";
    echo "Code 1 length: " . strlen($testCode1) . " characters\n";
    echo "Code 2 length: " . strlen($shortCode) . " characters\n";
    if (isset($result['warning'])) {
        echo "Warning: {$result['warning']}\n";
    }
}
