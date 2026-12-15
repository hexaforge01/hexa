CXX ?= g++
CXXFLAGS ?= -std=c++17 -O2 -Wall -Wextra -pedantic
.PHONY: test serve clean
hexa: main.cpp
	$(CXX) $(CXXFLAGS) main.cpp -o hexa
test: hexa
	python3 test_hexa.py ./hexa
	python3 test_hexa.py tests/web-cli.js
	node tests/examples.js ./hexa
serve:
	python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
clean:
	rm -f hexa
