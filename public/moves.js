function addMoveIfAvailable(position, moves, from, to) {
	const movingColor = getPieceColor(position[from]);
	const targetColor = getPieceColor(position[to]);
	
	if (targetColor != movingColor)
		moves.push({ from, to });
}

function addPawnMoves(position, moves, from, attackOnly) {
	const movingColor = getPieceColor(position[from]);
	const startCol = column(from);
	const startRow = row(from);
	const direction = movingColor == 'valkoinen' ? 1 : -1;

	for (const colOffset of [-1, 1]) {
		const targetCol = startCol + colOffset;
		const targetRow = startRow + direction;

		if (!isOnBoard(targetCol, targetRow))
			continue;

		const to = squareIndex(targetCol, targetRow);
		const isEnemyPiece = position[to] && getPieceColor(position[to]) != movingColor;

		if (attackOnly || isEnemyPiece) {
			moves.push({ from, to });
		}
	}

	if (attackOnly)
		return;

	const oneStepRow = startRow + direction;

	if (!isOnBoard(startCol, oneStepRow))
		return;

	const oneStep = squareIndex(startCol, oneStepRow);

	if (position[oneStep])
		return;

	moves.push({ from, to: oneStep });

	// kahden pitkä siirto sallittu vain oman värin lähtöriviltä
	const startingRow = movingColor == 'valkoinen' ? 1 : 6;
	const twoStepRow = startRow + 2 * direction;

	if (startRow != startingRow || !isOnBoard(startCol, twoStepRow))
		return;

	const twoStep = squareIndex(startCol, twoStepRow);

	if (!position[twoStep])
		moves.push({ from, to: twoStep });
}

const KNIGHT_OFFSETS = [
						[1, 2],
						[2, 1],
						[2, -1],
						[1, -2],
						[-1, -2],
						[-2, -1],
						[-2, 1],
						[-1, 2]
					];

const ATTACK_DIRECTIONS = [
	[1, 0], [-1, 0], [0, 1], [0, -1],
	[1, 1], [1, -1], [-1, 1], [-1, -1]
];

const BISHOP_DIRECTIONS = [
	[1, 1], [1, -1], [-1, 1], [-1, -1]
];

const ROOK_DIRECTIONS = [
	[1, 0], [-1, 0], [0, 1], [0, -1]
];

function addKnightMoves(position, moves, from) {
	const startCol = column(from);
	const startRow = row(from);

	for (const [colOffset, rowOffset] of KNIGHT_OFFSETS) {
		const targetCol = startCol + colOffset;
		const targetRow = startRow + rowOffset;

		if (isOnBoard(targetCol, targetRow))
			addMoveIfAvailable(position, moves, from, squareIndex(targetCol, targetRow));

	}
}

function addKingMoves(position, moves, from) {
	const startCol = column(from);
	const startRow = row(from);

	for (const colOffset of [-1, 0, 1]) {
		for (const rowOffset of [-1, 0, 1]) {

			if (colOffset == 0 && rowOffset == 0)
				continue;

			const targetCol = startCol + colOffset;
			const targetRow = startRow + rowOffset;

			if (isOnBoard(targetCol, targetRow))
				addMoveIfAvailable(position, moves, from, squareIndex(targetCol, targetRow));

		}
	}
}

function addSlidingMoves(position, moves, from, directions) {
	const movingColor = getPieceColor(position[from]);
	const startCol = column(from);
	const startRow = row(from);

	for (const [colDirection, rowDirection] of directions) {
		let nextCol = startCol + colDirection;
		let nextRow = startRow + rowDirection;

		while (isOnBoard(nextCol, nextRow)) {
			const to = squareIndex(nextCol, nextRow);
			const targetColor = getPieceColor(position[to]);
			
			if (targetColor == movingColor)
				break;

			moves.push({ from, to });

			if (position[to])
				break;

			nextCol += colDirection;
			nextRow += rowDirection;
		}
	}
}

function generateMoves(position, from, attackOnly = false) {
	const piece = position[from];

	if (!piece)
		return [];

	const pieceType = piece.toLowerCase();
	const moves = [];

	if (pieceType == 'p')
		addPawnMoves(position, moves, from, attackOnly);
	else if (pieceType == 'n') 
		addKnightMoves(position, moves, from);
	else if (pieceType == 'b')
		addSlidingMoves(position, moves, from, BISHOP_DIRECTIONS);
	else if (pieceType == 'r')
		addSlidingMoves(position, moves, from, ROOK_DIRECTIONS);
	else if (pieceType == 'q')
		addSlidingMoves(position, moves, from, ATTACK_DIRECTIONS);
	else if (pieceType == 'k')
		addKingMoves(position, moves, from);

	// Matti tunnistetaan jos kuningasta vastaan hyökätään ja kuninkaalla
	// ei ole laillisia siirtoja
	return attackOnly ? moves : moves.filter(move => position[move.to]?.toLowerCase() != 'k');
}

function isSquareAttacked(position, square, attackingColor) {
	if (square < 0 || square >= 64)
		return false;

	const targetCol = column(square);
	const targetRow = row(square);
	const white = attackingColor == 'valkoinen';
	const pawn = white ? 'P' : 'p';
	const knight = white ? 'N' : 'n';
	const bishop = white ? 'B' : 'b';
	const rook = white ? 'R' : 'r';
	const queen = white ? 'Q' : 'q';
	const king = white ? 'K' : 'k';

	// sotilaan lähtöruutu on hyökkäyssuuntaan nähden kohteen takana
	const pawnRow = targetRow + (white ? -1 : 1);
	for (const colOffset of [-1, 1]) {
		const pawnCol = targetCol + colOffset;

		if (isOnBoard(pawnCol, pawnRow) && position[squareIndex(pawnCol, pawnRow)] == pawn)
			return true;
	}

	if (getPieceColor(position[square]) == attackingColor)
		return false;

	for (const [colOffset, rowOffset] of KNIGHT_OFFSETS) {
		const fromCol = targetCol + colOffset;
		const fromRow = targetRow + rowOffset;

		if (isOnBoard(fromCol, fromRow) && position[squareIndex(fromCol, fromRow)] == knight)
			return true;
	}

	// kaikista suunnista vain eka nappula voi uhata linjaa pitkin
	for (const [colOffset, rowOffset] of ATTACK_DIRECTIONS) {
		let fromCol = targetCol + colOffset;
		let fromRow = targetRow + rowOffset;
		let distance = 1;
		const slidingPiece = colOffset == 0 || rowOffset == 0 ? rook : bishop;

		while (isOnBoard(fromCol, fromRow)) {
			const piece = position[squareIndex(fromCol, fromRow)];

			if (piece) {
				if (piece == queen || piece == slidingPiece || (distance == 1 && piece == king))
					return true;
				break;
			}

			fromCol += colOffset;
			fromRow += rowOffset;
			distance += 1;
		}
	}

	return false;
}

function getLegalMoves(position, movingColor) {
	const legalMoves = [];

	const king = movingColor == 'valkoinen' ? 'K' : 'k';
	const opponent = getOpponentColor(movingColor);

	// käy läpi koko lauta, kuningas pitää käsitellä erikseen
	for (let from = 0; from < 64; from += 1) {
		if (!position[from])
			continue;

		if (getPieceColor(position[from]) != movingColor)
			continue;

		for (const move of generateMoves(position, from)) {
			const nextPosition = applyMove(position, move);
			const kingSquare = nextPosition.indexOf(king);

			if (!isSquareAttacked(nextPosition, kingSquare, opponent))
				legalMoves.push(move);
		}
	}

	return legalMoves;
}
