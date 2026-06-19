const board_width = 10;
const board_height = 10;

let board = new Array(board_height);
for(let i = 0; i < board_height; i++) {
	board[i] = new Array(board_width);
	for(let j = 0; j < board_width; j++) {
		board[i][j] = i+1;
	}
}

let x = 0;
let y = 0;
let n = board_height;
for(let i = n - 1; i >= 0; i -= 2) {
	x += i * 4;
	y += 1;

	for(let j = 0; j < i; j++) {
		board[j + y - 1][y] = x + j;
	}

	for(let ii = 0; ii < i; ii++){
		board[y-1][y + ii] = x - ii;
	}

	let R = board[n - y][y - 1] + 1;
	for(let k = 0; k < i; k++) {
		board[n - y][y + k] = R + k;
	}

	for(let j = y; j < y + i - 1; j++) {
		board[j][n - y] = board[j - 1][n - y] - 1
	}
}

for(let i = 0; i < board_height; i++) {
	for(let j = 0; j < board_width; j++) {
		board[i][j] -= 1;
	}
}

const suitMap = ["C", "D", "S", "H"]; 

function getCardForNum(num) {
    if (num == 0 || num == 9 || num == 18 || num == 27) return "FREE";
    if (num >= 27) num -= 1;
    if (num >= 18) num -= 1;
    if (num >= 9) num -= 1;
    num -= 1; 

    let suitIdx = Math.floor(num / 12) % 4;
    let card_id = num % 12; 
    
    let suit = suitMap[suitIdx];
    let rank = card_id + 2;
    if (card_id == 11) rank = "A";
    if (card_id == 10) rank = "K";
    if (card_id == 9) rank = "Q";
    return rank + suit;
}

const result = [];
for(let i=0; i<10; i++) {
    const row = [];
    for(let j=0; j<10; j++) {
        row.push(getCardForNum(board[i][j]));
    }
    result.push(row);
}
console.log(JSON.stringify(result));
