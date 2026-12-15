#include <map>
#include <set>
#include <iomanip>
#include <iostream>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
#include <stdexcept>
#include <cctype>
#include <unordered_map>
#include <variant>
#include <cmath>
#include <algorithm>
using namespace std;

enum class Type {
    Show, Let, Const, Identifier, Number, String,
    Plus, Minus, Star, Slash, Percent, Power, Colon, Equal,
    LParen, RParen, Semicolon, LBrace, RBrace,
    If, Else, True, False, Ask, Num,
    EqualEqual, NotEqual, Less, LessEqual, Greater, GreaterEqual,
    Not, WordNot, And, Or, Say, Set, Keep, BlockEnd, Repeat, While, Define, Return, Comma, Break, Continue, For, In, LBracket, RBracket, End
};
struct Token { Type type; string text; size_t line; };
struct Value;
using Array = vector<Value>;
using Dict = map<string, Value>;
using ValueBase = variant<double, string, bool, Array, Dict>;
struct Value : ValueBase {
    using ValueBase::ValueBase;
    using ValueBase::operator=;
    bool operator==(const Value& rhs) const {
        return static_cast<const ValueBase&>(*this) == static_cast<const ValueBase&>(rhs);
    }
    bool operator!=(const Value& rhs) const { return !(*this == rhs); }
};

vector<Token> tokenize(const string& source) {
    vector<Token> tokens;
    size_t i = 0, line = 1;
    while (i < source.size()) {
        char c = source[i];
        if (isspace(static_cast<unsigned char>(c))) {
            if (c == '\n') ++line;
            ++i; continue;
        }
        if (c == '#' || (c == '/' && i + 1 < source.size() && source[i + 1] == '/')) {
            while (i < source.size() && source[i] != '\n') ++i;
            continue;
        }
        if (isdigit(static_cast<unsigned char>(c)) ||
            (c == '.' && i + 1 < source.size() && isdigit(static_cast<unsigned char>(source[i+1])))) {
            size_t start = i;
            while (i < source.size() && isdigit(static_cast<unsigned char>(source[i]))) ++i;
            if (i < source.size() && source[i] == '.') {
                ++i;
                while (i < source.size() && isdigit(static_cast<unsigned char>(source[i]))) ++i;
            }
            if (i < source.size() && (source[i]=='e' || source[i]=='E')) {
                ++i;
                if (i < source.size() && (source[i]=='-' || source[i]=='+')) ++i;
                if (i == source.size() || !isdigit((unsigned char)source[i]))
                    throw runtime_error("Line " + to_string(line) + ": Invalid numeric literal");
                while (i < source.size() && isdigit((unsigned char)source[i])) ++i;
            }
            tokens.push_back({Type::Number, source.substr(start, i-start), line});
            continue;
        }
        if (isalpha(static_cast<unsigned char>(c)) || c == '_') {
            size_t start = i++;
            while (i < source.size() && (isalnum(static_cast<unsigned char>(source[i])) || source[i] == '_')) ++i;
            string word = source.substr(start, i-start);
            Type type = Type::Identifier;
            if (word == "show") type = Type::Show;
            else if (word == "let") type = Type::Let;
            else if (word == "const") type = Type::Const;
            else if (word == "if") type = Type::If;
            else if (word == "else") type = Type::Else;
            else if (word == "true") type = Type::True;
            else if (word == "false") type = Type::False;
            else if (word == "ask") type = Type::Ask;
            else if (word == "num") type = Type::Num;
            else if (word == "say") type = Type::Say;
            else if (word == "set") type = Type::Set;
            else if (word == "keep") type = Type::Keep;
            else if (word == "end") type = Type::BlockEnd;
            else if (word == "repeat") type = Type::Repeat;
            else if (word == "while") type = Type::While;
            else if (word == "for") type = Type::For;
            else if (word == "in") type = Type::In;
            else if (word == "define") type = Type::Define;
            else if (word == "return") type = Type::Return;
            else if (word == "break") type = Type::Break;
            else if (word == "continue") type = Type::Continue;
            else if (word == "and") type = Type::And;
            else if (word == "or") type = Type::Or;
            else if (word == "not") type = Type::WordNot;
            tokens.push_back({type, word, line});
            continue;
        }
        if (c == '"') {
            size_t startLine = line;
            string value;
            ++i;
            while (i < source.size() && source[i] != '"') {
                if (source[i] == '\n') throw runtime_error("Line " + to_string(startLine) + ": Unclosed string");
                if (source[i] == '\\') {
                    if (++i == source.size()) break;
                    switch (source[i]) {
                        case 'n': value += '\n'; break;
                        case 't': value += '\t'; break;
                        case '"': value += '"'; break;
                        case '\\': value += '\\'; break;
                        default: throw runtime_error("Line " + to_string(line) + ": Unknown escape sequence");
                    }
                    ++i;
                } else value += source[i++];
            }
            if (i == source.size()) throw runtime_error("Line " + to_string(startLine) + ": Unclosed string");
            ++i;
            tokens.push_back({Type::String, value, startLine});
            continue;
        }
        if (i + 1 < source.size()) {
            string pair = source.substr(i, 2);
            const unordered_map<string, Type> pairs = {
                {"**", Type::Power}, {"==", Type::EqualEqual}, {"!=", Type::NotEqual},
                {"<=", Type::LessEqual}, {">=", Type::GreaterEqual},
                {"&&", Type::And}, {"||", Type::Or}
            };
            auto it = pairs.find(pair);
            if (it != pairs.end()) {
                tokens.push_back({it->second, pair, line});
                i += 2; continue;
            }
        }
        Type type;
        switch (c) {
            case '+': type = Type::Plus; break;
            case '-': type = Type::Minus; break;
            case '*': type = Type::Star; break;
            case '/': type = Type::Slash; break;
            case '%': type = Type::Percent; break;
            case ':': type = Type::Colon; break;
            case '=': type = Type::Equal; break;
            case '(': type = Type::LParen; break;
            case ')': type = Type::RParen; break;
            case ',': type = Type::Comma; break;
            case '[': type = Type::LBracket; break;
            case ']': type = Type::RBracket; break;
            case ';': type = Type::Semicolon; break;
            case '{': type = Type::LBrace; break;
            case '}': type = Type::RBrace; break;
            case '<': type = Type::Less; break;
            case '>': type = Type::Greater; break;
            case '!': type = Type::Not; break;
            default: throw runtime_error("Line " + to_string(line) + ": Unexpected character: " + c);
        }
        tokens.push_back({type, string(1,c), line});
        ++i;
    }
    tokens.push_back({Type::End, "", line});
    return tokens;
}

// UTF-8 code points for indexing and len(). size() keeps the v0.0.6 byte count.
Array characters(const string& s) {
    Array result;
    for (size_t i = 0; i < s.size();) {
        size_t first = i++;
        while (i < s.size() && (s[i] & 0xc0) == 0x80) ++i;
        result.emplace_back(s.substr(first, i-first));
    }
    return result;
}
string asText(const Value& value, bool nested=false) {
    if (holds_alternative<string>(value)) {
        const string& s = get<string>(value);
        if (!nested) return s;
        string out = "\"";
        for (char c : s) {
            if (c == '"' || c == '\\') out += '\\';
            if (c == '\n') out += "\\n";
            else if (c == '\t') out += "\\t";
            else if (c == '\r') out += "\\r";
            else out += c;
        }
        return out + '"';
    }
    if (holds_alternative<bool>(value)) return get<bool>(value) ? "true" : "false";
    if (auto items = get_if<Array>(&value)) {
        string out = "[";
        for (const auto& item : *items) {
            if (out.size() > 1) out += ", ";
            out += asText(item, true);
        }
        return out + "]";
    }
    if (auto items = get_if<Dict>(&value)) {
        string out = "{";
        for (const auto& item : *items) {
            if (out.size() > 1) out += ", ";
            out += asText(item.first, true) + ": " + asText(item.second, true);
        }
        return out + "}";
    }
    double x = get<double>(value);
    if (x == 0) return "0";
    ostringstream out;
    if (trunc(x)==x && abs(x)<=9007199254740991.0) out << fixed << setprecision(0) << x;
    else out << setprecision(15) << x;
    return out.str();
}
const set<string> builtins = {
    "size","len","range","text","type","abs","floor","ceil","round","sqrt","min","max",
    "lower","upper","split","join","keys","values","has","sum","reverse","contains"
};

// Parse every branch, but evaluate only the active branch.
// This also provides short-circuit evaluation for && and ||.
class Parser {
    struct Variable { Value value; bool constant; };
    vector<unordered_map<string, Variable>> scopes{1};
    const vector<Token>& tokens;
    size_t pos = 0;
    struct Function { vector<string> params; size_t body; };
    unordered_map<string, Function> functions;
    vector<size_t> callBases;
    size_t functionDepth = 0, loopDepth = 0, blockDepth = 0;
    size_t nesting = 0;
    struct Depth {
        size_t& n;
        explicit Depth(size_t& n) : n(n) { ++n; }
        ~Depth() { --n; }
    };
    void checkDepth() const {
        if (nesting > 1024 || blockDepth > 512) fail("Expression or block is nested too deeply");
    }
    enum class Control { Break, Continue };
    struct Returned { Value value; };
    // Prevent unbounded C++ recursion from user-defined calls.
    static constexpr size_t maxCalls = 128;
    [[noreturn]] void fail(const string& message) const {
        throw runtime_error("Line " + to_string(tokens[pos ? pos-1 : 0].line) + ": " + message);
    }
    bool match(Type type) {
        if (tokens[pos].type != type) return false;
        ++pos; return true;
    }
    void expect(Type type, const string& message) {
        if (!match(type)) fail(message);
    }
    Variable* lookup(const string& name) {
        size_t first = callBases.empty() ? 0 : callBases.back();
        for (size_t i = scopes.size(); i > first; --i) {
            auto found = scopes[i-1].find(name);
            if (found != scopes[i-1].end()) return &found->second;
        }
        if (first != 0) {
            auto found = scopes[0].find(name);
            if (found != scopes[0].end()) return &found->second;
        }
        return nullptr;
    }
    void finish(bool legacy = false) {
        if (match(Type::Semicolon)) return;
        if (!legacy && (tokens[pos].type == Type::End || tokens[pos].line > tokens[pos-1].line)) return;
        fail(legacy ? "Expected ';'" : "Expected a new line or ';'");
    }
    void header() {
        if (tokens[pos].type == Type::End || tokens[pos].line == tokens[pos-1].line)
            fail("Expected a new line after block header");
    }
    void assign(const string& name, Value value) {
        auto* var = lookup(name);
        if (!var) scopes.back().emplace(name, Variable{value, false});
        else {
            if (var->constant) fail("Cannot modify constant: " + name);
            var->value = value;
        }
    }
    Value call(const string& name, const vector<Value>& args) {
        if (name == "range") {
            if (args.empty() || args.size()>3) fail("range() expects 1 to 3 arguments");
            double start = args.size()==1 ? 0 : number(args[0]);
            double stop = number(args[args.size()==1 ? 0 : 1]);
            double step = args.size()==3 ? number(args[2]) : 1;
            for (double x : {start,stop,step})
                if (!isfinite(x) || floor(x)!=x || abs(x)>9007199254740991.0)
                    fail("range() expects safe whole numbers");
            if (step==0) fail("range() step cannot be zero");
            if ((stop-start)/step > 1000000) fail("range() permits at most 1000000 items");
            Array result;
            for (double i=start; step>0 ? i<stop : i>stop; i+=step) result.emplace_back(i);
            return result;
        }
        if (builtins.count(name)) {
            bool binary = name=="min" || name=="max" || name=="join" || name=="split" || name=="has" || name=="contains";
            if (args.size()!=(binary?2u:1u)) fail("Wrong number of arguments: " + name);
            const Value &a = args[0];
            if (name=="text") return asText(a);
            if (name=="type") {
                static const string names[]={"number","string","boolean","array","dictionary"};
                return names[a.index()];
            }
            if (name=="size" || name=="len") {
                if (auto x=get_if<string>(&a)) return double(name=="len" ? characters(*x).size() : x->size());
                if (auto x=get_if<Dict>(&a)) return double(x->size());
                return double(array(a).size());
            }
            if (name=="keys" || name=="values" || name=="has") {
                auto d=get_if<Dict>(&a);
                if (!d) fail("Expected a dictionary");
                if (name=="has") return bool(d->count(str(args[1])));
                Array result;
                for (const auto& p:*d) result.emplace_back(name=="keys"?Value(p.first):p.second);
                return result;
            }
            if (name=="lower" || name=="upper") {
                string s = str(a);
                for (char& c : s) if ((unsigned char)c<128) c = char(name=="lower" ? tolower(c) : toupper(c));
                return s;
            }
            if (name=="split") {
                const auto &s=str(a), &sep=str(args[1]);
                if (sep.empty()) return characters(s);
                Array result;
                size_t i=0,j;
                while ((j=s.find(sep,i))!=string::npos) {
                    result.emplace_back(s.substr(i,j-i));
                    i=j+sep.size();
                }
                result.emplace_back(s.substr(i));
                return result;
            }
            if (name=="join") {
                const auto& sep=str(args[1]);
                string result;
                bool first=true;
                for (const auto& x:array(a)) {
                    if (!first) result+=sep;
                    result+=asText(x);
                    first=false;
                }
                return result;
            }
            if (name=="contains") {
                if (auto s=get_if<string>(&a)) return s->find(str(args[1]))!=string::npos;
                const auto& v=array(a);
                return find(v.begin(),v.end(),args[1])!=v.end();
            }
            if (name=="reverse") {
                if (auto s=get_if<string>(&a)) {
                    auto parts=characters(*s);
                    string result;
                    for (auto i=parts.rbegin(); i!=parts.rend(); ++i) result+=str(*i);
                    return result;
                }
                Array v=array(a);
                reverse(v.begin(),v.end());
                return v;
            }
            if (name=="sum") {
                double total=0;
                for (const auto& x:array(a)) total=finiteResult(total+number(x));
                return total;
            }
            double x=number(a);
            if (name=="min") return min(x,number(args[1]));
            if (name=="max") return max(x,number(args[1]));
            if (name=="abs") return abs(x);
            if (name=="floor") return floor(x);
            if (name=="ceil") return ceil(x);
            if (name=="round") return round(x);
            if (x<0) fail("sqrt() expects a non-negative number");
            return sqrt(x);
        }
        auto it = functions.find(name);
        if (it == functions.end()) fail("Undefined function: " + name);
        const Function fn = it->second;
        if (args.size() != fn.params.size()) fail("Wrong number of arguments: " + name);
        if (callBases.size() >= maxCalls) fail("Maximum function call depth exceeded");
        size_t saved = pos, oldLoop = loopDepth;
        callBases.push_back(scopes.size());
        scopes.emplace_back();
        for (size_t i = 0; i < args.size(); ++i)
            scopes.back().emplace(fn.params[i], Variable{args[i], false});
        ++functionDepth;
        loopDepth = 0;
        pos = fn.body;
        Value result = false;
        bool returned = false;
        try { body(true, false, false); }
        catch (const Returned& r) { result = r.value; returned = true; }
        pos = saved;
        loopDepth = oldLoop;
        --functionDepth;
        scopes.pop_back();
        callBases.pop_back();
        if (!returned) fail("Function did not return a value: " + name);
        return result;
    }
    double finiteResult(double x) const {
        if (!isfinite(x)) fail("Numeric result out of range");
        return x;
    }
    const string& str(const Value& v) const {
        if (auto s=get_if<string>(&v)) return *s;
        fail("Expected a string");
    }
    double number(const Value& v) const {
        if (!holds_alternative<double>(v)) fail("Expected a number");
        return get<double>(v);
    }
    bool boolean(const Value& v) const {
        if (!holds_alternative<bool>(v)) fail("Expected a boolean");
        return get<bool>(v);
    }
    Value convertNumber(const Value& v) {
        if (holds_alternative<double>(v)) return v;
        if (!holds_alternative<string>(v)) fail("num() expects a string or number");
        string text = get<string>(v);
        if (text.find_first_of("xX")!=string::npos) fail("Invalid number: "+text);
        size_t used = 0;
        double result = 0;
        try { result = stod(text, &used); }
        catch (const out_of_range&) { fail("Invalid number: " + text); }
        catch (const invalid_argument&) { fail("Invalid number: " + text); }
        while (used < text.size() && isspace(static_cast<unsigned char>(text[used]))) ++used;
        if (used != text.size() || !isfinite(result)) fail("Invalid number: " + text);
        return result;
    }
    const Array& array(const Value& v) const {
        if (!holds_alternative<Array>(v)) fail("Expected an array");
        return get<Array>(v);
    }
    size_t index(const Value& v, size_t length) const {
        double n = number(v);
        if (!isfinite(n) || n < 0 || floor(n) != n || n >= double(length))
            fail("Array index out of bounds");
        return static_cast<size_t>(n);
    }
    Value factor(bool run) {
        Depth guard(nesting);
        checkDepth();
        if (match(Type::Minus)) { Value v = factor(run); return run ? Value(-number(v)) : Value(0.0); }
        if (match(Type::Plus)) { Value v = factor(run); return run ? Value(number(v)) : Value(0.0); }
        if (match(Type::Not)) { Value v = factor(run); return run ? Value(!boolean(v)) : Value(0.0); }
        Value value = primary(run);
        while (match(Type::LBracket)) {
            Value sub = expression(run);
            expect(Type::RBracket, "Expected ']'");
            if (run) {
                Value item;
                if (auto d=get_if<Dict>(&value)) {
                    auto i=d->find(str(sub));
                    if (i==d->end()) fail("Missing key: "+str(sub));
                    item=i->second;
                } else if (auto s=get_if<string>(&value)) {
                    auto parts=characters(*s);
                    item=parts[index(sub,parts.size())];
                } else {
                    const auto& items=array(value);
                    item=items[index(sub,items.size())];
                }
                value=std::move(item);
            }
        }
        if (match(Type::Power)) {
            Value exp=factor(run);
            if (run) value=finiteResult(pow(number(value),number(exp)));
        }
        return value;
    }
    Value primary(bool run) {
        if (match(Type::LBrace)) {
            Dict d;
            if (!match(Type::RBrace)) {
                do {
                    Value key=expression(run);
                    expect(Type::Colon,"Expected ':'");
                    Value value=expression(run);
                    if (run && !d.emplace(str(key),std::move(value)).second)
                        fail("Duplicate key: "+str(key));
                } while (match(Type::Comma));
                expect(Type::RBrace,"Expected '}'");
            }
            return d;
        }
        if (match(Type::LBracket)) {
            Array items;
            if (!match(Type::RBracket)) {
                do { items.push_back(expression(run)); } while (match(Type::Comma));
                expect(Type::RBracket, "Expected ']'");
            }
            return run ? Value(std::move(items)) : Value(false);
        }
        if (match(Type::Number)) {
            if (!run) return 0.0;
            try { return stod(tokens[pos-1].text); }
            catch (const exception&) { fail("Invalid numeric literal"); }
        }
        if (match(Type::String)) return tokens[pos-1].text;
        if (match(Type::True)) return true;
        if (match(Type::False)) return false;
        if (match(Type::Identifier)) {
            string name = tokens[pos-1].text;
            if (match(Type::LParen)) {
                vector<Value> args;
                if (!match(Type::RParen)) {
                    do { args.push_back(expression(run)); } while (match(Type::Comma));
                    expect(Type::RParen, "Expected ')'");
                }
                return run ? call(name, args) : Value(0.0);
            }
            if (!run) return 0.0;
            auto* var = lookup(name);
            if (!var) fail("Undefined variable: " + name);
            return var->value;
        }
        if (tokens[pos].type == Type::Ask || tokens[pos].type == Type::Num) {
            bool ask = tokens[pos++].type == Type::Ask;
            expect(Type::LParen, "Expected '('");
            Value arg = expression(run);
            expect(Type::RParen, "Expected ')'");
            if (!run) return 0.0;
            if (!ask) return convertNumber(arg);
            cout << asText(arg) << flush;
            string input;
            if (!getline(cin, input)) fail("No input available");
            return input;
        }
        if (match(Type::LParen)) {
            Value value = expression(run);
            expect(Type::RParen, "Expected ')'");
            return value;
        }
        fail("Expected an expression");
    }
    Value term(bool run) {
        Value value = factor(run);
        while (true) {
            if (match(Type::Star)) {
                Value rhs = factor(run);
                if (run) value = finiteResult(number(value) * number(rhs));
            } else if (match(Type::Percent)) {
                Value rhs=factor(run);
                if (run) {
                    double divisor=number(rhs);
                    if (divisor==0) fail("Division by zero");
                    value=fmod(number(value),divisor);
                }
            } else if (match(Type::Slash)) {
                Value rhs = factor(run);
                if (run) {
                    double divisor = number(rhs);
                    if (divisor == 0) fail("Division by zero");
                    value = finiteResult(number(value) / divisor);
                }
            } else return value;
        }
    }
    Value sum(bool run) {
        Value value = term(run);
        while (true) {
            if (match(Type::Plus)) {
                Value rhs = term(run);
                if (run) {
                    if (holds_alternative<string>(value) || holds_alternative<string>(rhs))
                        value = asText(value) + asText(rhs);
                    else value = finiteResult(number(value) + number(rhs));
                }
            } else if (match(Type::Minus)) {
                Value rhs = term(run);
                if (run) value = finiteResult(number(value) - number(rhs));
            } else return value;
        }
    }
    Value comparison(bool run) {
        Value value = sum(run);
        while (true) {
            Type op = tokens[pos].type;
            if (op != Type::Less && op != Type::LessEqual && op != Type::Greater && op != Type::GreaterEqual) return value;
            ++pos;
            Value rhs = sum(run);
            if (run) {
                double a = number(value), b = number(rhs);
                if (op == Type::Less) value = a < b;
                else if (op == Type::LessEqual) value = a <= b;
                else if (op == Type::Greater) value = a > b;
                else value = a >= b;
            }
        }
    }
    Value equality(bool run) {
        Value value = comparison(run);
        while (true) {
            Type op = tokens[pos].type;
            if (op != Type::EqualEqual && op != Type::NotEqual) return value;
            ++pos;
            Value rhs = comparison(run);
            if (run) value = op == Type::EqualEqual ? value == rhs : value != rhs;
        }
    }
    Value logicalNot(bool run) {
        Depth guard(nesting);
        checkDepth();
        if (match(Type::WordNot)) {
            Value value = logicalNot(run);
            return run ? Value(!boolean(value)) : Value(false);
        }
        return equality(run);
    }
    Value logicalAnd(bool run) {
        Value value = logicalNot(run);
        while (match(Type::And)) {
            bool left = run && boolean(value);
            Value rhs = logicalNot(left);
            if (run) value = left && boolean(rhs);
        }
        return value;
    }
    Value expression(bool run) {
        Value value = logicalAnd(run);
        while (match(Type::Or)) {
            bool left = run && boolean(value);
            Value rhs = logicalAnd(run && !left);
            if (run) value = left || boolean(rhs);
        }
        return value;
    }
    // A block can use braces (legacy) or an explicit end keyword.
    void body(bool run, bool braces, bool scoped = true) {
        if (run && scoped) scopes.emplace_back();
        ++blockDepth;
        checkDepth();
        try {
            while (braces ? tokens[pos].type != Type::RBrace :
                    (tokens[pos].type != Type::BlockEnd && tokens[pos].type != Type::Else)) {
                if (tokens[pos].type == Type::End) fail(braces ? "Expected '}'" : "Expected 'end'");
                statement(run);
            }
        } catch (...) {
            --blockDepth;
            if (run && scoped) scopes.pop_back();
            throw;
        }
        --blockDepth;
        if (run && scoped) scopes.pop_back();
    }
    void conditional(bool run, bool englishOnly = false) {
        Depth guard(nesting);
        checkDepth();
        Value condition = expression(run);
        bool take = run && boolean(condition);
        bool braces = match(Type::LBrace);
        if (englishOnly && braces) fail("Use 'end' for this if block");
        if (!braces) header();
        body(take, braces);
        if (braces) {
            expect(Type::RBrace, "Expected '}'");
            if (match(Type::Else)) {
                if (match(Type::If)) conditional(run && !take);
                else {
                    expect(Type::LBrace, "Expected '{'");
                    body(run && !take, true);
                    expect(Type::RBrace, "Expected '}'");
                }
            }
        } else {
            if (match(Type::Else)) {
                if (match(Type::If)) { conditional(run && !take, true); return; }
                header();
                body(run && !take, false);
            }
            expect(Type::BlockEnd, "Expected 'end'");
            finish();
        }
    }
    void loop(bool run, bool repeat) {
        size_t conditionStart = pos;
        // Validate the complete loop once without evaluating it.
        expression(false);
        bool braces = match(Type::LBrace);
        if (!braces) header();
        size_t start = pos;
        Depth loopGuard(loopDepth);
        body(false, braces);
        expect(braces ? Type::RBrace : Type::BlockEnd, braces ? "Expected '}'" : "Expected 'end'");
        if (!braces) finish();
        size_t after = pos;
        if (run) {
            double count = 0;
            if (repeat) {
                pos = conditionStart;
                count = number(expression(true));
                if (!isfinite(count) || count < 0 || floor(count) != count || count > 9007199254740991.0)
                    fail("repeat expects a non-negative whole number");
            }
            for (double i = 0;; ++i) {
                if (repeat) { if (i >= count) break; }
                else {
                    pos = conditionStart;
                    if (!boolean(expression(true))) break;
                }
                pos = start;
                try { body(true, braces); }
                catch (Control c) { if (c == Control::Break) break; }
            }
        }
        pos = after;
    }
    void forLoop(bool run) {
        expect(Type::Identifier, "Expected loop variable");
        string name = tokens[pos-1].text;
        expect(Type::In, "Expected 'in'");
        Value iterable = expression(run);
        header();
        size_t start = pos;
        Depth loopGuard(loopDepth);
        body(false, false);
        expect(Type::BlockEnd, "Expected 'end'");
        finish();
        size_t after = pos;
        if (run) {
            if (auto s=get_if<string>(&iterable)) iterable=characters(*s);
            if (auto d=get_if<Dict>(&iterable)) {
                Array keys;
                for (const auto& pair : *d) keys.emplace_back(pair.first);
                iterable=std::move(keys);
            }
            const Array& items=array(iterable);
            for (const auto& item : items) {
                scopes.emplace_back();
                scopes.back().emplace(name, Variable{item, false});
                pos = start;
                bool stop = false;
                try { body(true, false, false); }
                catch (Control c) { stop = c == Control::Break; }
                catch (...) { scopes.pop_back(); throw; }
                scopes.pop_back();
                if (stop) break;
            }
        }
        pos = after;
    }
    bool word(const string& text) {
        if (tokens[pos].type != Type::Identifier || tokens[pos].text != text) return false;
        ++pos;
        return true;
    }
    void mutateArray(bool run, bool adding) {
        Value item = expression(run);
        if (!word(adding ? "to" : "from")) fail(adding ? "Expected 'to'" : "Expected 'from'");
        expect(Type::Identifier, "Expected array name");
        string name = tokens[pos-1].text;
        finish();
        if (!run) return;
        auto* var = lookup(name);
        if (!var) fail("Undefined variable: " + name);
        if (var->constant) fail("Cannot modify constant: " + name);
        if (!holds_alternative<Array>(var->value)) fail("Expected an array");
        auto& items = get<Array>(var->value);
        if (adding) items.push_back(item);
        else {
            auto found = find(items.begin(), items.end(), item);
            if (found != items.end()) items.erase(found);
        }
    }
    void define(bool run) {
        if (blockDepth || functionDepth) fail("Functions must be defined at the top level");
        expect(Type::Identifier, "Expected a function name");
        string name = tokens[pos-1].text;
        if (builtins.count(name)) fail("Reserved built-in function: " + name);
        expect(Type::LParen, "Expected '('");
        vector<string> params;
        if (!match(Type::RParen)) {
            do {
                expect(Type::Identifier, "Expected a parameter name");
                string param = tokens[pos-1].text;
                for (const auto& existing : params) if (existing == param) fail("Duplicate parameter: " + param);
                params.push_back(param);
            } while (match(Type::Comma));
            expect(Type::RParen, "Expected ')'");
        }
        header();
        size_t start = pos;
        ++functionDepth;
        body(false, false);
        --functionDepth;
        expect(Type::BlockEnd, "Expected 'end'");
        finish();
        if (run && !functions.emplace(name, Function{params, start}).second) fail("Function already defined: " + name);
    }
    void statement(bool run) {
        if (match(Type::If)) {
            conditional(run);
        } else if (match(Type::Repeat)) {
            loop(run, true);
        } else if (match(Type::While)) {
            loop(run, false);
        } else if (match(Type::For)) {
            forLoop(run);
        } else if (tokens[pos].type == Type::Identifier &&
                   (tokens[pos].text == "add" || tokens[pos].text == "remove") &&
                   tokens[pos+1].type != Type::Equal) {
            bool adding = tokens[pos++].text == "add";
            mutateArray(run, adding);
        } else if (match(Type::Define)) {
            define(run);
        } else if (match(Type::Return)) {
            if (!functionDepth) fail("return is only allowed inside a function");
            Value value = expression(run);
            finish();
            if (run) throw Returned{value};
        } else if (tokens[pos].type == Type::Break || tokens[pos].type == Type::Continue) {
            bool stop = tokens[pos++].type == Type::Break;
            if (!loopDepth) fail("break and continue are only allowed inside a loop");
            finish();
            if (run) throw stop ? Control::Break : Control::Continue;
        } else if (match(Type::Say)) {
            Value value = expression(run);
            finish();
            if (run) cout << asText(value) << '\n';
        } else if (match(Type::Ask)) {
            expect(Type::Identifier, "Expected a variable name after ask");
            string name = tokens[pos-1].text;
            Value prompt = expression(run);
            finish();
            if (run) {
                auto* var = lookup(name);
                if (var && var->constant) fail("Cannot modify constant: " + name);
                cout << asText(prompt) << flush;
                string input;
                if (!getline(cin, input)) fail("No input available");
                assign(name, input);
            }
        } else if (match(Type::Set)) {
            expect(Type::Identifier, "Expected a variable name");
            string name = tokens[pos-1].text;
            Array path;
            while (match(Type::LBracket)) {
                path.push_back(expression(run));
                expect(Type::RBracket, "Expected ']'");
            }
            expect(Type::Equal, "Expected '='");
            Value value = expression(run);
            finish();
            if (!run) return;
            if (path.empty()) { assign(name, std::move(value)); return; }
            auto* var = lookup(name);
            if (!var) fail("Undefined variable: " + name);
            if (var->constant) fail("Cannot modify constant: " + name);
            Value* dest = &var->value;
            for (size_t i=0; i<path.size(); ++i) {
                if (auto d=get_if<Dict>(dest)) {
                    const string& key = str(path[i]);
                    if (i+1<path.size() && !d->count(key)) fail("Missing key: "+key);
                    dest=&(*d)[key];
                } else if (auto a=get_if<Array>(dest)) {
                    dest=&(*a)[index(path[i],a->size())];
                } else fail("Expected an array or dictionary");
            }
            *dest = std::move(value);
        } else if (match(Type::Show)) {
            expect(Type::LParen, "Expected '('");
            Value value = expression(run);
            expect(Type::RParen, "Expected ')'");
            finish(true);
            if (run) cout << asText(value) << '\n';
        } else if (tokens[pos].type == Type::Let || tokens[pos].type == Type::Const || tokens[pos].type == Type::Keep) {
            Type kind = tokens[pos++].type;
            bool constant = kind != Type::Let;
            expect(Type::Identifier, "Expected a variable name");
            string name = tokens[pos-1].text;
            if (run && scopes.back().count(name)) fail("Variable already declared: " + name);
            expect(Type::Equal, "Expected '='");
            Value value = expression(run);
            finish(kind != Type::Keep);
            if (run) scopes.back().emplace(name, Variable{value, constant});
        } else if (match(Type::Identifier)) {
            string name = tokens[pos-1].text;
            Variable* var = run ? lookup(name) : nullptr;
            if (run && !var) fail("Undefined variable: " + name);
            if (run && var->constant) fail("Cannot modify constant: " + name);
            expect(Type::Equal, "Expected '='");
            Value value = expression(run);
            finish(true);
            if (run) var->value = value;
        } else fail("Expected a command (say, set, ask, if, repeat, while, define...)");
    }

public:
    explicit Parser(const vector<Token>& input) : tokens(input) {}
    void run() {
        while (tokens[pos].type != Type::End) statement(true);
    }
};

int main(int argc, char* argv[]) {
    if (argc==2 && string(argv[1])=="--version") { cout << "Hexa 0.1.0\n"; return 0; }
    if (argc != 2) { cerr << "Usage: hexa <filename>\n"; return 1; }
    ifstream file(argv[1]);
    if (!file) { cerr << "Error: Cannot open file\n"; return 1; }
    stringstream buffer;
    buffer << file.rdbuf();
    try {
        vector<Token> tokens = tokenize(buffer.str());
        Parser parser(tokens);
        parser.run();
    } catch (const exception& e) {
        cerr << "Hexa error: " << e.what() << '\n';
        return 1;
    }
    return 0;
}
