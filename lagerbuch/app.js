const QRCode=(()=>{const modules={"./QR8bitByte":function(module,exports,require){
var QRMode = require('./QRMode');

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

module.exports = QR8bitByte;

},
"./QRBitBuffer":function(module,exports,require){
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

module.exports = QRBitBuffer;

},
"./QRErrorCorrectLevel":function(module,exports,require){
module.exports = {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


},
"./QRMaskPattern":function(module,exports,require){
module.exports = {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

},
"./QRMath":function(module,exports,require){
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

module.exports = QRMath;

},
"./QRMode":function(module,exports,require){
module.exports = {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

},
"./QRPolynomial":function(module,exports,require){
var QRMath = require('./QRMath');

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

module.exports = QRPolynomial;

},
"./QRRSBlock":function(module,exports,require){
var QRErrorCorrectLevel = require('./QRErrorCorrectLevel');

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

module.exports = QRRSBlock;

},
"./QRUtil":function(module,exports,require){
var QRMode = require('./QRMode');
var QRPolynomial = require('./QRPolynomial');
var QRMath = require('./QRMath');
var QRMaskPattern = require('./QRMaskPattern');

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

module.exports = QRUtil;

},
"./index":function(module,exports,require){
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = require('./QR8bitByte');
var QRUtil = require('./QRUtil');
var QRPolynomial = require('./QRPolynomial');
var QRRSBlock = require('./QRRSBlock');
var QRBitBuffer = require('./QRBitBuffer');

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

module.exports = QRCode;

}},cache={};function req(name){if(cache[name])return cache[name].exports;const m=cache[name]={exports:{}};modules[name](m,m.exports,req);return m.exports;}return req("./index");})();
const $=s=>document.querySelector(s),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=k=>'<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+({scan:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20 14v2m-6 5h4m3-3v3"/>',product:'<path d="M3 7l9-4 9 4v10l-9 4-9-4V7zm0 0 9 4 9-4m-9 4v10"/>',station:'<path d="M3 21h18M5 21V7l7-4 7 4v14M9 10h1m4 0h1m-6 4h1m4 0h1m-5 7v-4h4v4"/>',report:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 3v18m0-12h12m-12 6h12"/>',check:'<path d="m5 12 4 4L19 6"/>',plus:'<path d="M12 5v14M5 12h14"/>'}[k]||'')+'</svg>';
const today=()=>{let d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
const money=c=>new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(c/100),fmt=x=>new Intl.NumberFormat('de-DE',{maximumFractionDigits:6}).format(x),lineTotal=l=>Math.round(l.quantity*l.priceCents),receiptTotal=r=>r.lines.reduce((a,l)=>a+lineTotal(l),0);
const STORE='qr-lagerbuch-direct-drive-v1',blankDraft=()=>({stationId:'',date:today(),note:'',lines:[]});
let state={events:[],outbox:[],draft:blankDraft(),device:uid(),config:{deviceName:'',account:'',accountName:''},folderId:'',cloudFiles:[],lastSync:''};
try{let stored=localStorage.getItem(STORE);if(stored)state={...state,...JSON.parse(stored)}}catch{}
function persist(next){try{localStorage.setItem(STORE,JSON.stringify(next));state=next;return true}catch{toast('Lokaler Speicher voll oder nicht verfügbar. Daten wurden nicht gespeichert.',true);return false}}
let view='book',filter='',year=String(new Date().getFullYear()),filterStation='',busy=false,lastError='',stream=null,scanToken=0,archived=false,showReceipt=null;
const nav=[['book','Erfassen','scan','Entnahmeschein','Artikel für eine Haushaltsstelle erfassen.'],['products','Artikel','product','Artikel','Artikel, Preise und QR-Etiketten verwalten.'],['stations','Haushaltsstellen','station','Haushaltsstellen','Gebäude und Verbrauchsstellen verwalten.'],['report','Abrechnung','report','Jahresabrechnung','Verbrauch und Kosten aller synchronisierten Entnahmescheine.']];
function model(events=[...state.events,...state.outbox]){
 const products=new Map(),stations=new Map(),receipts=new Map(),voids=new Set(),seen=new Set();
 for(const e of events){if(seen.has(e.id))continue;seen.add(e.id);const p=e.payload;if(e.type==='product')products.set(p.id,p);if(e.type==='station')stations.set(p.id,p);if(e.type==='receipt')receipts.set(p.id,p);if(e.type==='void')voids.add(p.receiptId)}
 const sort=(a,b)=>a.name.localeCompare(b.name,'de');return {products:[...products.values()].sort(sort),stations:[...stations.values()].sort(sort),receipts:[...receipts.values()].map(r=>({...r,void:voids.has(r.id)})).sort((a,b)=>b.created.localeCompare(a.created))};
}
const findP=id=>model().products.find(p=>p.id===id),findS=id=>model().stations.find(s=>s.id===id);
const withDraft=d=>persist({...state,draft:{...state.draft,...d}});
function emit(type,payload,changes={}){if(!canBook()||(!adminRole()&&type!=='receipt')){toast('Dieses Gerät ist für diese Aktion nicht freigeschaltet.',true);return false}const e={id:uid(),type,payload,at:new Date().toISOString(),device:state.device};if(!persist({...state,...changes,outbox:[...state.outbox,e]}))return false;render();void sync();return true}
function toast(msg,error=false){const t=$('#toast');t.hidden=false;t.className='toast'+(error?' error':'');t.textContent=msg;clearTimeout(t._timer);t._timer=setTimeout(()=>t.hidden=true,5000)}
function syncLabel(){let n=state.outbox.length,role=currentRole();return busy?['Synchronisierung läuft …',false]:lastError?[lastError+(n?' · '+n+' ausstehend':''),true]:!navigator.onLine?[n+' ausstehend · offline',true]:!tokenValid()?['Google-Anmeldung erforderlich'+(n?' · '+n+' ausstehend':''),true]:!state.folderId?['Lagerbuch noch nicht eingerichtet',true]:!canBook()?[(role==='pending'?'Wartet auf Freigabe':role==='revoked'?'Gerät gesperrt':'Gerätefreigabe erforderlich'),true]:n?[n+' Änderungen ausstehend',true]:state.lastSync?['Synchronisiert · '+new Date(state.lastSync).toLocaleString('de-DE'),false]:['Bereit zum Abgleich',false]}
function syncStatus(){const [label,warn]=syncLabel();$('#status').textContent=label;$('#statusdot').className='dot'+(warn?' offline':'');let el=$('#syncbar');if(el){el.className='syncbar'+(warn?' warn':'');el.firstElementChild.textContent=label;el.lastElementChild.textContent=state.outbox.length+' ausstehend'}}
const GOOGLE_CLIENT_ID='347941912083-p5ubbqpfmoerpo1tpdkdl6s8ndd44jdg.apps.googleusercontent.com';
const SCOPE='https://www.googleapis.com/auth/drive.file';
const DRIVE='https://www.googleapis.com/drive/v3';
let accessToken='',tokenExpires=0,tokenClient=null,account=null;
const tokenValid=()=>!!accessToken&&Date.now()<tokenExpires;
const cloudOrder=e=>[e._time||'',e._file||'',String(e._index||0).padStart(6,'0')].join('|');
function mergeEvents(events){let seen=new Set();return events.slice().sort((a,b)=>cloudOrder(a).localeCompare(cloudOrder(b))).filter(e=>{if(seen.has(e.id))return false;seen.add(e.id);return true})}
function deviceMap(events=state.events){const m=new Map();for(let e of events){let p=e.payload;if(e.type==='device-request'&&!m.has(p.id))m.set(p.id,{id:p.id,name:p.name,role:'pending',lastSync:e._time||e.at});if(e.type==='device-role'){let old=m.get(p.id)||{};m.set(p.id,{...old,id:p.id,name:p.name||old.name,role:p.role,lastSync:old.lastSync||e._time||e.at})}if(e.type==='receipt'&&m.has(e.device)){let d=m.get(e.device);d.lastSync=e._time||e.at}}return m}
function currentRole(){return deviceMap().get(state.device)?.role||''}
function canBook(){return ['admin','device'].includes(currentRole())}
function adminRole(){return currentRole()==='admin'}
function rawEvent(type,payload){return{id:uid(),type,payload,at:new Date().toISOString(),device:state.device}}
function login(){
 if(!navigator.onLine)return toast('Google-Anmeldung benötigt Internet.',true);
 if(!window.google?.accounts?.oauth2){if(!document.querySelector('[data-gis-reload]')){const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';script.async=true;script.dataset.gisReload='1';script.onload=()=>toast('Google-Anmeldung bereit. Bitte erneut anklicken.');script.onerror=()=>{script.remove();toast('Google-Anmeldedienst nicht erreichbar.',true)};document.head.appendChild(script)}return toast('Google-Anmeldedienst lädt. Bitte in Kürze erneut anklicken.')}
 if(!tokenClient)tokenClient=google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CLIENT_ID,scope:SCOPE,include_granted_scopes:false,callback:async r=>{
  if(r.error){toast('Google-Anmeldung nicht bestätigt.',true);return}
  accessToken=r.access_token;tokenExpires=Date.now()+Math.max(0,Number(r.expires_in||3600)-60)*1000;
  try{const a=await drive('/about?fields=user(displayName,emailAddress,permissionId)');
   if(state.config.account&&state.config.account!==a.user.permissionId){accessToken='';tokenExpires=0;account=null;throw Error('Dieses Gerät ist bereits mit einem anderen Google-Konto verbunden. Bitte bisheriges Konto verwenden.')}
   account=a.user;if(!persist({...state,config:{...state.config,account:a.user.permissionId,accountName:a.user.emailAddress}}))throw Error('Lokaler Speicher nicht verfügbar');
   await connectFolder();
  }catch(e){if(!state.folderId){accessToken='';tokenExpires=0}toast(e.message,true);render()}
 },error_callback:()=>toast('Google-Anmeldung abgebrochen.',true)});
 tokenClient.requestAccessToken({prompt:'',hint:state.config.accountName||undefined});
}
async function drive(path,options={}){
 if(!tokenValid())throw Error('Bitte Google-Anmeldung erneuern.');
 let url=path.startsWith('https://www.googleapis.com/')?path:DRIVE+path;
 let r=await fetch(url,{...options,headers:{Authorization:'Bearer '+accessToken,...(options.headers||{})},cache:'no-store'});
 if(r.status===401){accessToken='';tokenExpires=0;throw Error('Google-Anmeldung abgelaufen. Bitte erneut anmelden.')}
 if(!r.ok){let msg='Google Drive meldet Fehler '+r.status;try{msg+=(await r.json()).error?.message?': '+(r.status===403?'Zugriff nicht erlaubt':'Anfrage fehlgeschlagen'):''}catch{}throw Error(msg)}
 return r.json();
}
async function listDrive(q,fields='id,name,createdTime,appProperties'){
 let files=[],pageToken='';do{let p=new URLSearchParams({q,fields:'nextPageToken,files('+fields+')',pageSize:'1000',spaces:'drive'});if(pageToken)p.set('pageToken',pageToken);let r=await drive('/files?'+p);files.push(...(r.files||[]));pageToken=r.nextPageToken||''}while(pageToken);return files;
}
function driveQ(s){return String(s).replace(/\\/g,'\\\\').replace(/'/g,"\\'")}
async function connectFolder(){
 if(state.folderId){let f=await drive('/files/'+encodeURIComponent(state.folderId)+'?fields=id,name,trashed,appProperties');if(f.trashed||f.appProperties?.qrLagerbuch!=='v1')throw Error('Lagerbuch-Ordner nicht verfügbar.');await sync(true);return}
 let folders=await listDrive("trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='qrLagerbuch' and value='v1' }");
 if(folders.length===0){createFolderDialog();return}
 if(folders.length>1){modal('<div class="between"><h2>Lagerbuch auswählen</h2><button class="btn close">×</button></div><p>Mehrere Lagerbücher gefunden. Wähle den richtigen Ordner.</p>'+folders.map(f=>'<button class="btn wide" style="margin-top:8px" data-folder="'+esc(f.id)+'">'+esc(f.name)+' · '+esc(f.createdTime?.slice(0,10)||'')+'</button>').join(''));document.querySelectorAll('[data-folder]').forEach(b=>b.onclick=async()=>{if(persist({...state,folderId:b.dataset.folder})){closeModal();await sync(true)}});return}
 if(persist({...state,folderId:folders[0].id})){closeModal();await sync(true)}
}
function createFolderDialog(){
 modal('<div class="between"><h2>Lagerbuch erstmalig einrichten</h2><button class="btn close">×</button></div><p>Kein Lagerbuch in diesem Google-Konto gefunden. Richte es einmal am Hauptrechner ein. Deine Zählerbuch-Daten werden nicht verändert.</p><div class="field"><label class="label">Gerätename</label><input id="adminName" value="Hauptrechner" maxlength="100"></div><button id="createFolder" class="btn primary wide">Neues Lagerbuch anlegen</button>');
 $('#createFolder').onclick=async()=>{let b=$('#createFolder'),name=$('#adminName').value.trim()||'Hauptrechner';b.disabled=true;try{
  let f=await drive('/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'QR-Lagerbuch',mimeType:'application/vnd.google-apps.folder',appProperties:{qrLagerbuch:'v1'}})});
  if(!persist({...state,folderId:f.id,initializing:true,config:{...state.config,deviceName:name}}))throw Error('Speicher nicht verfügbar');
  closeModal();await sync(true)
 }catch(e){toast(e.message,true);b.disabled=false}};
}
function eventValid(e){return e&&typeof e.id==='string'&&typeof e.device==='string'&&typeof e.at==='string'&&e.payload&&typeof e.payload==='object'&&['product','station','receipt','void','device-request','device-role'].includes(e.type)}
async function fetchCloud(){
 const files=await listDrive("'"+driveQ(state.folderId)+"' in parents and trashed = false and appProperties has { key='qrLagerbuchLog' and value='v1' }");
 const seen=new Set(state.cloudFiles||[]);let events=[...state.events],newIds=[...(state.cloudFiles||[])];
 const actual=new Set(files.map(x=>x.id));if(newIds.some(id=>!actual.has(id)))throw Error('Eine zuvor synchronisierte Lagerbuch-Datei fehlt in Drive. Bitte Datenordner prüfen.');
 for(let f of files){if(seen.has(f.id))continue;let payload=await drive('/files/'+encodeURIComponent(f.id)+'?alt=media');if(payload.format!=='qr-lagerbuch-log-v1'||!Array.isArray(payload.events)||!payload.events.every(eventValid))throw Error('Ungültige Lagerbuch-Datei in Drive.');payload.events.forEach((e,i)=>events.push({...e,_time:f.createdTime,_file:f.id,_index:i}));newIds.push(f.id)}
 return {events:mergeEvents(events),cloudFiles:newIds};
}
async function pushCloud(events){
 if(!events.length)return null;
 const boundary='lagerbuch_'+uid().replace(/-/g,''),meta={name:'Lagerbuch-'+new Date().toISOString().replace(/[:.]/g,'-')+'-'+uid()+'.json',parents:[state.folderId],mimeType:'application/json',appProperties:{qrLagerbuchLog:'v1'}};
 const body='--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(meta)+'\r\n--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify({format:'qr-lagerbuch-log-v1',events})+'\r\n--'+boundary+'--';
 const f=await drive('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,createdTime',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body});
 return {events:events.map((e,i)=>({...e,_time:f.createdTime,_file:f.id,_index:i})),fileId:f.id};
}
async function sync(show=false){
 if(busy)return false;
 if(!navigator.onLine){if(show)toast('Offline: Buchungen bleiben auf diesem Gerät.');syncStatus();return false}
 if(!tokenValid()){if(show)login();syncStatus();return false}
 if(!state.folderId){if(show)await connectFolder();return false}
 busy=true;lastError='';syncStatus();try{
  const c=await fetchCloud(),ids=new Set(c.events.map(e=>e.id));if(!persist({...state,...c,outbox:state.outbox.filter(e=>!ids.has(e.id))}))throw Error('Lokaler Speicher nicht verfügbar');
  let role=currentRole();
  // First device becomes administrator only when this device explicitly created the empty folder.
  if(state.initializing&&!deviceMap().size){let e=rawEvent('device-role',{id:state.device,name:state.config.deviceName||'Hauptrechner',role:'admin'}),r=await pushCloud([e]);if(!persist({...state,events:mergeEvents([...state.events,...r.events]),cloudFiles:[...state.cloudFiles,r.fileId],initializing:false}))throw Error('Lokaler Speicher nicht verfügbar');role=currentRole()}
  if(state.initializing&&deviceMap().size)persist({...state,initializing:false});
  if(!['admin','device'].includes(role)){if(role==='revoked')lastError='Gerät gesperrt – Entnahmen bleiben lokal';else if(role==='pending')lastError='Gerät wartet auf Freigabe';else lastError='Gerätefreigabe erforderlich';return false}
  const batch=state.outbox.slice(0,100);
  if(batch.some(e=>role!=='admin'&&e.type!=='receipt'))throw Error('Nicht freigegebene Änderung in Warteschlange.');
  if(batch.length){const r=await pushCloud(batch);const ack=new Set(batch.map(e=>e.id));if(!persist({...state,events:mergeEvents([...state.events,...r.events]),cloudFiles:[...state.cloudFiles,r.fileId],outbox:state.outbox.filter(e=>!ack.has(e.id)),lastSync:new Date().toISOString()}))throw Error('Lokaler Speicher nicht verfügbar')}
  else persist({...state,lastSync:new Date().toISOString()});
  if(show)toast('Google-Drive-Abgleich erfolgreich.');return true;
 }catch(e){lastError=e.message||'Abgleich nicht möglich';if(show)toast(lastError,true);return false}
 finally{busy=false;render();if(state.outbox.length>0&&!lastError&&navigator.onLine&&tokenValid()&&canBook())setTimeout(()=>sync(),100)}
}
async function requestDevice(){
 if(!tokenValid()||!state.folderId)return login();
 let name=$('#requestName').value.trim();if(!name)return toast('Bitte einen Gerätenamen eingeben.',true);
 busy=true;render();try{let c=await fetchCloud();if(!persist({...state,...c}))throw Error('Speicher nicht verfügbar');if(currentRole())return;
 let r=await pushCloud([rawEvent('device-request',{id:state.device,name})]);persist({...state,events:mergeEvents([...state.events,...r.events]),cloudFiles:[...state.cloudFiles,r.fileId],config:{...state.config,deviceName:name}});toast('Freigabe beantragt. Am Hauptrechner bestätigen.');
 }catch(e){toast(e.message,true)}finally{busy=false;render()}
}
function manageDevices(){
 if(!adminRole())return toast('Nur Administratoren können Geräte verwalten.',true);
 modal('<div class="between"><h2>Geräteverwaltung</h2><button class="btn close">×</button></div><p>Öffne das Lagerbuch auf einem weiteren Handy, melde dich mit demselben Google-Konto an und beantrage die Freigabe. Bestätige das Gerät hier.</p><button id="syncDevices" class="btn wide">Geräteliste aktualisieren</button><div id="deviceList"></div>');
 const draw=()=>{$('#deviceList').innerHTML=[...deviceMap().values()].map(d=>'<div class="listrow"><div><strong>'+esc(d.name||d.id.slice(0,8))+'</strong><div class="small muted">'+esc({admin:'Administrator',device:'Freigeschaltet',pending:'Wartet auf Freigabe',revoked:'Gesperrt'}[d.role]||d.role)+(d.id===state.device?' · Dieses Gerät':'')+'</div></div>'+(d.role==='pending'||d.role==='revoked'?'<button class="btn primary" data-approve="'+esc(d.id)+'">Freigeben</button>':d.role==='device'?'<button class="btn danger" data-revoke="'+esc(d.id)+'">Sperren</button>':'')+'</div>').join('');
 document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>changeDevice(b.dataset.approve,'device'));document.querySelectorAll('[data-revoke]').forEach(b=>b.onclick=()=>{if(confirm('Gerät sperren? Bereits erfasste Entnahmen bleiben erhalten.'))changeDevice(b.dataset.revoke,'revoked')})};
 const changeDevice=async(id,role)=>{if(!tokenValid())return login();if(!adminRole())return;let d=deviceMap().get(id);if(!d||d.role==='admin')return;if(persist({...state,outbox:[...state.outbox,rawEvent('device-role',{id,name:d.name,role})]})){closeModal();await sync(true);manageDevices()}};
 $('#syncDevices').onclick=async()=>{await sync(true);if($('#deviceList'))draw()};draw();
}

function goto(v){view=v;filter='';archived=false;showReceipt=null;render();window.scrollTo(0,0)}
function render(){if(!adminRole()&&view!=='book')view='book';$('#connect').textContent=tokenValid()?'Google Drive':'Mit Google anmelden';const n=nav.find(x=>x[0]===view);$('#heading').textContent=n[3];$('#subtitle').textContent=n[4];$('#nav').innerHTML=nav.filter(x=>adminRole()||x[0]==='book').map(x=>'<button data-nav="'+x[0]+'" class="'+(x[0]===view?'active':'')+'">'+ico(x[2])+esc(x[1])+'</button>').join('');document.querySelectorAll('[data-nav]').forEach(b=>b.onclick=()=>goto(b.dataset.nav));const label=syncLabel();$('#view').innerHTML='<div id="syncbar" class="syncbar'+(label[1]?' warn':'')+'"><span>'+esc(label[0])+'</span><strong>'+state.outbox.length+' ausstehend</strong></div><div id="content"></div>';if(!canBook()){renderWelcome();syncStatus();return}if(view==='book')renderBook();if(view==='products'||view==='stations')renderMaster();if(view==='report')renderReport();syncStatus()}
function opts(rows,id,extra=()=> ''){return '<option value="">Bitte auswählen</option>'+rows.map(r=>'<option value="'+esc(r.id)+'" '+(r.id===id?'selected':'')+'>'+esc(r.code+' · '+r.name+extra(r))+'</option>').join('')}
function renderBook(){const m=model(),d=state.draft,s=findS(d.stationId),p=m.products.filter(p=>!p.archived),ss=m.stations.filter(s=>!s.archived||s.id===d.stationId),receipts=m.receipts.filter(r=>!r.void),todayStats=receipts.filter(r=>r.date===today());
 $('#content').innerHTML='<div class="summary"><div class="stat"><strong>'+todayStats.length+'</strong><span>Entnahmescheine heute</span></div><div class="stat"><strong>'+money(todayStats.reduce((a,r)=>a+receiptTotal(r),0))+'</strong><span>Verbrauch heute</span></div><div class="stat"><strong>'+state.outbox.length+'</strong><span>Ausstehend</span></div></div><div class="grid"><section class="panel"><div class="between"><h2>Neue Entnahme</h2><span class="tag">Entwurf gespeichert</span></div><div class="field"><label class="label">Haushaltsstelle</label><div class="scanrow"><select id="station">'+opts(ss,d.stationId,s=>s.building?' · '+s.building:'')+'</select><button class="btn" id="scanStation">'+ico('scan')+' Scan</button></div></div><div class="field"><label class="label">Datum</label><input id="date" type="date" value="'+esc(d.date)+'"></div><div class="field"><label class="label">Artikel hinzufügen</label><div class="scanrow"><select id="product" class="product-select">'+opts(p,'',r=>' ('+money(r.priceCents)+'/'+r.unit+')')+'</select><button class="btn" id="scanProduct">'+ico('scan')+' Scan</button></div><button id="addLine" class="btn wide" style="margin-top:8px">'+ico('plus')+' Artikel hinzufügen</button></div><h3>Artikelpositionen ('+d.lines.length+')</h3>'+(d.lines.length?d.lines.map((l,i)=>'<div class="line-item"><div class="between"><div><strong>'+esc(l.name)+'</strong><div class="small muted">'+money(l.priceCents)+' / '+esc(l.unit)+'</div></div><button class="btn danger" data-remove="'+i+'" aria-label="Artikel entfernen">×</button></div><div class="between" style="margin-top:8px"><div class="row"><button class="btn" data-minus="'+i+'">−</button><input aria-label="Menge '+esc(l.name)+'" class="amount" type="number" step="any" min="0.000001" value="'+l.quantity+'" data-qty="'+i+'"><button class="btn" data-plus="'+i+'">+</button></div><strong data-total="'+i+'">'+money(lineTotal(l))+'</strong></div></div>').join(''):'<div class="empty">Noch keine Artikel erfasst.</div>')+'<div class="field" style="margin-top:15px"><label class="label">Notiz (optional)</label><input id="note" value="'+esc(d.note)+'" placeholder="z. B. Anforderung"></div><div class="receipt-total"><span>Gesamtbetrag</span><strong id="grand">'+money(d.lines.reduce((a,l)=>a+lineTotal(l),0))+'</strong></div><button id="saveReceipt" class="btn primary wide" '+(!s||s.archived||!d.lines.length?'disabled':'')+'>'+ico('check')+' Gesamte Entnahme speichern</button><p class="help">Offline wird der komplette Entnahmeschein lokal gespeichert und beim nächsten erfolgreichen Abgleich übertragen.</p></section><section class="panel"><div class="between"><h2>Letzte Entnahmescheine</h2>'+(adminRole()?'<button class="btn" id="all">Abrechnung</button>':'')+'</div>'+(receipts.length?receipts.slice(0,6).map(r=>'<div class="listrow"><div><strong>'+esc(r.stationName)+'</strong><div class="small muted">'+esc(r.no)+' · '+esc(r.date.split('-').reverse().join('.'))+' · '+r.lines.length+' Pos.</div></div><strong>'+money(receiptTotal(r))+'</strong></div>').join(''):'<div class="empty">Noch keine Entnahmen vorhanden.</div>')+'</section></div>';
 $('#station').onchange=e=>{withDraft({stationId:e.target.value});render()};$('#date').onchange=e=>withDraft({date:e.target.value});$('#note').oninput=e=>withDraft({note:e.target.value});$('#scanStation').onclick=()=>openScanner('station');$('#scanProduct').onclick=()=>openScanner('product');$('#addLine').onclick=()=>addProduct($('#product').value);if($('#all'))$('#all').onclick=()=>goto('report');
 const qty=(i,n,rerender)=>{if(!Number.isFinite(n)||n<=0)return;let lines=state.draft.lines.map((l,j)=>i===j?{...l,quantity:n}:l);if(!withDraft({lines}))return;if(rerender)render();else{document.querySelector('[data-total="'+i+'"]').textContent=money(lineTotal(lines[i]));$('#grand').textContent=money(lines.reduce((a,l)=>a+lineTotal(l),0))}};
 document.querySelectorAll('[data-qty]').forEach(b=>{b.oninput=()=>{if(Number(b.value)>0&&Number.isFinite(Number(b.value)))qty(+b.dataset.qty,Number(b.value),false)};b.onchange=()=>{if(!Number.isFinite(Number(b.value))||Number(b.value)<=0){b.value=state.draft.lines[+b.dataset.qty].quantity;return toast('Menge muss größer als 0 sein.',true)}qty(+b.dataset.qty,Number(b.value),false)}});
 document.querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>qty(+b.dataset.minus,Math.max(1,state.draft.lines[+b.dataset.minus].quantity-1),true));document.querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>qty(+b.dataset.plus,state.draft.lines[+b.dataset.plus].quantity+1,true));document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{withDraft({lines:state.draft.lines.filter((_,i)=>i!==+b.dataset.remove)});render()});
 $('#saveReceipt').onclick=()=>{let d=state.draft,s=findS(d.stationId);if(!s||s.archived||!d.lines.length||!/^\d{4}-\d{2}-\d{2}$/.test(d.date)||d.lines.some(l=>!Number.isFinite(l.quantity)||l.quantity<=0)){toast('Bitte Haushaltsstelle, Datum und Artikel prüfen.',true);return}let id=uid(),receipt={id,no:'E-'+d.date.replace(/-/g,'')+'-'+id.replace(/-/g,'').slice(0,10).toUpperCase(),stationId:s.id,stationName:s.name,stationCode:s.code,building:s.building||s.name,date:d.date,created:new Date().toISOString(),device:deviceMap().get(state.device)?.name||state.config.deviceName||state.device.slice(0,8),note:d.note,lines:d.lines};if(emit('receipt',receipt,{draft:{...blankDraft(),stationId:s.id}}))toast('Entnahmeschein gespeichert – sicher auf diesem Gerät.')};
}
function addProduct(id){const p=findP(id);if(!p||p.archived){toast('Bitte einen aktiven Artikel wählen.',true);return false}let lines=[...state.draft.lines],i=lines.findIndex(l=>l.productId===p.id&&l.priceCents===p.priceCents&&l.unit===p.unit);if(i>=0)lines[i]={...lines[i],quantity:lines[i].quantity+1};else lines.push({productId:p.id,code:p.code,name:p.name,unit:p.unit,priceCents:p.priceCents,quantity:1});if(!withDraft({lines}))return false;render();return true}
function modal(html){$('#modal').innerHTML='<div class="overlay"><div class="dialog" role="dialog" aria-modal="true">'+html+'</div></div>';$('#modal').querySelector('.close')?.addEventListener('click',closeModal);$('#modal').querySelector('.overlay').onclick=e=>{if(e.target.classList.contains('overlay'))closeModal()}}
function closeModal(){scanToken++;if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}$('#modal').innerHTML=''}
function renderMaster(){let isP=view==='products',name=isP?'Artikel':'Haushaltsstelle',rows=isP?model().products:model().stations,matched=rows.filter(r=>!r.deleted&&(archived||!r.archived)&&(r.name+' '+r.code+' '+(r.building||'')).toLowerCase().includes(filter.toLowerCase()));
 $('#content').innerHTML='<section class="panel"><div class="between"><h2>'+name+(isP?'':'n')+'</h2><button class="btn primary" id="add">'+ico('plus')+' Anlegen</button></div><div class="field"><input id="search" type="search" placeholder="Name oder Nummer suchen" value="'+esc(filter)+'"></div><label class="row small" style="margin-bottom:8px"><input style="width:auto;min-height:0" id="archived" type="checkbox" '+(archived?'checked':'')+'> Archivierte anzeigen</label>'+(matched.length?matched.map(r=>'<div class="listrow"><div><strong>'+esc(r.name)+'</strong><div class="small muted">'+esc(r.code)+(isP?' · '+esc(r.unit)+' · '+money(r.priceCents):r.building?' · '+esc(r.building):'')+'</div>'+(r.archived?'<span class="pill">Archiviert</span>':'')+'</div><div class="actions"><button class="btn" data-edit="'+esc(r.id)+'">Bearbeiten</button><button class="btn" data-qr="'+esc(r.id)+'">'+ico('scan')+' QR</button><button class="btn" data-archive="'+esc(r.id)+'">'+(r.archived?'Aktivieren':'Archivieren')+'</button>'+(!model().receipts.some(v=>isP?v.lines.some(l=>l.productId===r.id):v.stationId===r.id)?'<button class="btn danger" data-delete="'+esc(r.id)+'">Löschen</button>':'')+'</div></div>').join(''):'<div class="empty">Noch keine passenden Einträge.</div>')+'</section>';
 $('#add').onclick=()=>editMaster(isP);$('#archived').onchange=e=>{archived=e.target.checked;renderMaster()};$('#search').oninput=e=>{filter=e.target.value;renderMaster();$('#search').focus();$('#search').setSelectionRange(filter.length,filter.length)};document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editMaster(isP,rows.find(r=>r.id===b.dataset.edit)));document.querySelectorAll('[data-qr]').forEach(b=>b.onclick=()=>showQR(isP?'product':'station',rows.find(r=>r.id===b.dataset.qr)));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{let r=rows.find(r=>r.id===b.dataset.delete);if(confirm(name+' löschen? Bereits erfasste Buchungen bleiben erhalten.'))emit(isP?'product':'station',{...r,archived:true,deleted:true})});document.querySelectorAll('[data-archive]').forEach(b=>b.onclick=()=>{let r=rows.find(r=>r.id===b.dataset.archive);if(r.archived){emit(isP?'product':'station',{...r,archived:false});return}modal('<h2>'+name+' archivieren?</h2><p>Bestehende Entnahmen bleiben vollständig in der Abrechnung erhalten.</p><div class="actions"><button class="btn close">Abbrechen</button><button id="doArchive" class="btn primary">Archivieren</button></div>');$('#doArchive').onclick=()=>{if(emit(isP?'product':'station',{...r,archived:true})){closeModal();toast('Archiviert.')}}});
}
function editMaster(isP,r){const name=isP?'Artikel':'Haushaltsstelle';modal('<div class="between"><h2>'+name+' '+(r?'bearbeiten':'anlegen')+'</h2><button class="btn close">×</button></div><form id="masterform"><div class="field"><label class="label">Bezeichnung</label><input id="mname" maxlength="200" required value="'+esc(r?.name||'')+'"></div><div class="field"><label class="label">Nummer</label><input id="mcode" maxlength="100" required value="'+esc(r?.code||'')+'"></div>'+(isP?'<div class="field"><label class="label">Einheit</label><input id="munit" maxlength="50" required value="'+esc(r?.unit||'Stück')+'"></div><div class="field"><label class="label">Einzelpreis (€)</label><input id="mprice" type="number" min="0" max="1000000" step="0.01" required value="'+((r?.priceCents||0)/100).toFixed(2)+'"></div>':'<div class="field"><label class="label">Gebäude (optional)</label><input id="mbuilding" maxlength="200" value="'+esc(r?.building||'')+'"></div>')+'<button class="btn primary wide">Speichern</button></form>');
 $('#masterform').onsubmit=e=>{e.preventDefault();let p={id:r?.id||uid(),name:$('#mname').value.trim(),code:$('#mcode').value.trim(),archived:r?.archived||false};let rows=isP?model().products:model().stations;if(!p.name||!p.code||rows.some(v=>!v.deleted&&v.id!==p.id&&v.code.toLowerCase()===p.code.toLowerCase()))return toast('Bitte eindeutige Nummer und Namen verwenden.',true);if(isP){p.unit=$('#munit').value.trim();p.priceCents=Math.round(Number($('#mprice').value)*100);if(!p.unit||!Number.isSafeInteger(p.priceCents)||p.priceCents<0)return toast('Preis und Einheit prüfen.',true)}else p.building=$('#mbuilding').value.trim();if(emit(isP?'product':'station',p)){closeModal();toast(name+' gespeichert.')}};
}
function qrText(type,id){return 'QL-'+(type==='product'?'P':'S')+':'+id}
function qrMatrix(text){let code=new QRCode(3,1);code.addData(text);code.make();return code.modules}
function qrData(text){let m=qrMatrix(text),n=m.length,s=8,c=document.createElement('canvas');c.width=c.height=(n+8)*s;let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#000';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(m[y][x])ctx.fillRect((x+4)*s,(y+4)*s,s,s);return c.toDataURL()}
function showQR(type,r){let src=qrData(qrText(type,r.id));modal('<div class="between"><h2>QR-Etikett</h2><button class="btn close">×</button></div><div class="qrbox"><img src="'+src+'" alt="QR-Code"><strong>'+esc(r.name)+'</strong><span>'+esc(r.code)+'</span></div><p class="help">In der Lagerbuch-App scannen. Der Code ist unabhängig von Internet und Preisänderungen.</p><div class="actions"><button id="print" class="btn primary">Drucken</button><button id="download" class="btn">PNG speichern</button></div>');$('#labelprint').innerHTML='<h2>'+esc(r.name)+'</h2><p>'+esc(r.code)+'</p><img src="'+src+'">';$('#print').onclick=()=>window.print();$('#download').onclick=()=>downloadURL(src,'QR-'+r.code.replace(/[^\w-]/g,'-')+'.png')}
function applyCode(type,code){code=String(code).trim();const rows=type==='product'?model().products:model().stations,p=rows.find(x=>!x.archived&&(qrText(type,x.id)===code||x.id===code||x.code.toLowerCase()===code.toLowerCase()));if(!p){toast('Kein passender aktiver Eintrag gefunden.',true);return false}closeModal();if(type==='station'){withDraft({stationId:p.id});render()}else addProduct(p.id);toast(p.name+' '+(type==='station'?'ausgewählt':'hinzugefügt'));return true}
// Fixed-format scanner for the app's own offline QR labels. Native decoder is used where available.
// A near-front-facing image is compared against the cached QR matrix using three finder patterns.
function matchQR(image,candidates){
 const {width:w,height:h,data}=image;if(!candidates.length)return null;
 const gray=new Uint8Array(w*h);let sum=0;for(let i=0;i<gray.length;i++){gray[i]=(data[i*4]*77+data[i*4+1]*150+data[i*4+2]*29)>>8;sum+=gray[i]}
 const threshold=Math.max(55,Math.min(190,sum/gray.length*.8));const bit=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&gray[(y|0)*w+(x|0)]<threshold;
 function ratio(r){let m=r.reduce((a,b)=>a+b,0)/7;return m>=1.2&&r.every((v,i)=>Math.abs(v-m*(i===2?3:1))<m*(i===2?1.4:.75))?m:0}
 function vertical(x,y,m){x=Math.round(x);y=Math.round(y);if(!bit(x,y))return null;let lo=y,hi=y;while(lo>=0&&bit(x,lo)&&y-lo<m*5)lo--;while(hi<h&&bit(x,hi)&&hi-y<m*5)hi++;let center=hi-lo-1,a=lo,b=hi;while(a>=0&&!bit(x,a)&&lo-a<m*3)a--;while(b<h&&!bit(x,b)&&b-hi<m*3)b++;let c=a,d=b;while(c>=0&&bit(x,c)&&a-c<m*3)c--;while(d<h&&bit(x,d)&&d-b<m*3)d++;let r=[a-c,lo-a,center,b-hi,d-b],vm=ratio(r);if(!vm||Math.abs(vm-m)>m*.8)return null;return[(lo+hi)/2,vm]}
 let points=[];
 for(let y=2;y<h-2;y+=2){let runs=[],starts=[],color=bit(0,y),start=0;for(let x=1;x<=w;x++){let b=x<w?bit(x,y):!color;if(b!==color){runs.push(x-start);starts.push(start);if(runs.length>5){runs.shift();starts.shift()}if(color&&runs.length===5){let m=ratio(runs);if(m){let cx=starts[2]+runs[2]/2,v=vertical(cx,y,m);if(v){let found=points.find(p=>Math.hypot(p.x-cx,p.y-v[0])<m*2);if(found){let n=found.n+1;found.x=(found.x*found.n+cx)/n;found.y=(found.y*found.n+v[0])/n;found.m=(found.m*found.n+m)/n;found.n=n}else points.push({x:cx,y:v[0],m,n:1})}}}color=b;start=x}}}
 points=points.filter(p=>p.n>=2).sort((a,b)=>b.n-a.n).slice(0,12);let best={err:Infinity,value:null};
 for(let a of points)for(let b of points)for(let c of points){if(a===b||a===c||b===c)continue;let ux=b.x-a.x,uy=b.y-a.y,vx=c.x-a.x,vy=c.y-a.y,lu=Math.hypot(ux,uy),lv=Math.hypot(vx,vy),m=(a.m+b.m+c.m)/3;if(lu<12*m||lv<12*m||lu>33*m||lv>33*m||Math.abs(lu-lv)>Math.max(lu,lv)*.3||Math.abs(ux*vx+uy*vy)/(lu*lv)>.38)continue;
 let n=29,scale=n-7,buf=[];for(let y=0;y<n;y++)for(let x=0;x<n;x++){let xx=a.x+(x-3)*ux/scale+(y-3)*vx/scale,yy=a.y+(x-3)*uy/scale+(y-3)*vy/scale;buf.push(bit(Math.round(xx),Math.round(yy)))}
 for(let candidate of candidates){let err=0;for(let i=0;i<buf.length;i++){if(buf[i]!==candidate.matrix[(i/n)|0][i%n])err++;if(err>best.err)break}if(err<best.err)best={err,value:candidate.value}}
 }
 return best.err<29*29*.085?best.value:null;
}
async function openScanner(type){modal('<div class="between"><h2>QR-Code scannen</h2><button class="btn close">×</button></div><div id="videoarea"></div><p id="scanhelp" class="help">Code möglichst gerade und gut beleuchtet vor die Kamera halten.</p><form id="manual"><div class="field"><label class="label">Artikel-/Haushaltsstellennummer oder QR-Text</label><input id="manualcode" required placeholder="Code eingeben oder einfügen"></div><button class="btn primary wide">Übernehmen</button></form>');$('#manual').onsubmit=e=>{e.preventDefault();applyCode(type,$('#manualcode').value)};
 if(!navigator.mediaDevices?.getUserMedia){$('#scanhelp').textContent='Kamerazugriff nicht verfügbar. Nummer eingeben oder QR-Text aus der Handy-Kamera einfügen. Für Kamerazugriff ist HTTPS erforderlich.';return}
 const token=++scanToken;try{let s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});if(token!==scanToken){s.getTracks().forEach(t=>t.stop());return}stream=s;$('#videoarea').innerHTML='<video autoplay playsinline muted></video>';let v=$('#videoarea video');v.srcObject=s;await v.play();let detector=null;try{if('BarcodeDetector'in window)detector=new BarcodeDetector({formats:['qr_code']})}catch{}
 const rows=type==='product'?model().products:model().stations,candidates=rows.filter(r=>!r.archived).map(r=>({value:qrText(type,r.id),matrix:qrMatrix(qrText(type,r.id))}));let canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{willReadFrequently:true});
 const tick=async()=>{if(token!==scanToken)return;try{if(detector){let found=await detector.detect(v);if(found.length&&candidates.some(c=>c.value===found[0].rawValue)&&applyCode(type,found[0].rawValue))return}else if(v.videoWidth){let factor=Math.min(1,640/v.videoWidth);canvas.width=Math.round(v.videoWidth*factor);canvas.height=Math.round(v.videoHeight*factor);ctx.drawImage(v,0,0,canvas.width,canvas.height);let found=matchQR(ctx.getImageData(0,0,canvas.width,canvas.height),candidates);if(found&&applyCode(type,found))return}}catch{}setTimeout(tick,280)};tick()
 }catch{$('#scanhelp').textContent='Kamera nicht verfügbar. Bitte Berechtigung erteilen oder Nummer eingeben.'}}
function reportReceipts(){return model().receipts.filter(r=>!r.void&&r.date.startsWith(year+'-')&&(!filterStation||r.stationId===filterStation))}
function summaryRows(receipts){let stations=new Map(),products=new Map(),buildings=new Map(),details=[];for(let r of receipts){let total=receiptTotal(r),bkey=r.building||r.stationName,key=r.stationId+'|'+bkey,s=stations.get(key)||{code:r.stationCode,name:r.stationName,building:bkey,amount:0,count:0};s.amount+=total;s.count++;stations.set(key,s);let b=buildings.get(bkey)||{name:bkey,amount:0,count:0};b.amount+=total;b.count++;buildings.set(bkey,b);for(let l of r.lines){let k=[r.stationId,bkey,l.productId,l.unit,l.priceCents].join('|'),g=products.get(k)||{station:s.name,stationCode:s.code,building:bkey,code:l.code,name:l.name,unit:l.unit,priceCents:l.priceCents,quantity:0,amount:0};g.quantity+=l.quantity;g.amount+=lineTotal(l);products.set(k,g);details.push({r,l})}}
 for(let s of model().stations.filter(s=>!s.archived&&(!filterStation||s.id===filterStation))){if(receipts.some(r=>r.stationId===s.id))continue;let building=s.building||s.name;stations.set(s.id+'|'+building,{code:s.code,name:s.name,building,amount:0,count:0});if(!buildings.has(building))buildings.set(building,{name:building,amount:0,count:0})}
 return{stations:[...stations.values()].sort((a,b)=>a.code.localeCompare(b.code,'de',{numeric:true})),products:[...products.values()].sort((a,b)=>a.stationCode.localeCompare(b.stationCode,'de')||a.name.localeCompare(b.name,'de')),buildings:[...buildings.values()].sort((a,b)=>a.name.localeCompare(b.name,'de')),details}}
function renderReport(){let m=model(),rows=reportReceipts(),group=summaryRows(rows),ys=[...new Set([String(new Date().getFullYear()),year,...m.receipts.map(r=>r.date.slice(0,4))])].sort().reverse(),total=rows.reduce((a,r)=>a+receiptTotal(r),0);
 $('#content').innerHTML='<div class="between" style="margin-bottom:18px"><div class="actions"><select id="year" class="filter">'+ys.map(y=>'<option '+(year===y?'selected':'')+'>'+esc(y)+'</option>').join('')+'</select><select id="stationFilter" class="filter"><option value="">Alle Haushaltsstellen</option>'+m.stations.map(s=>'<option value="'+esc(s.id)+'" '+(s.id===filterStation?'selected':'')+'>'+esc(s.name)+'</option>').join('')+'</select></div><button id="export" class="btn primary">'+ico('report')+' Excel exportieren</button></div><div class="summary"><div class="stat"><strong>'+money(total)+'</strong><span>Gesamtkosten</span></div><div class="stat"><strong>'+rows.length+'</strong><span>Entnahmescheine</span></div><div class="stat"><strong>'+group.stations.length+'</strong><span>Verbrauchsstellen</span></div></div><section class="panel" style="margin-bottom:18px"><h2>Kosten je Gebäude</h2>'+(group.buildings.length?'<div class="tablewrap"><table><thead><tr><th>Gebäude</th><th class="num">Entnahmescheine</th><th class="num">Gesamtkosten</th></tr></thead><tbody>'+group.buildings.map(b=>'<tr><td>'+esc(b.name)+'</td><td class="num">'+b.count+'</td><td class="num"><strong>'+money(b.amount)+'</strong></td></tr>').join('')+'<tr><th>Gesamt</th><th></th><th class="num">'+money(total)+'</th></tr></tbody></table></div>':'<div class="empty">Keine Entnahmescheine im ausgewählten Jahr.</div>')+'</section><section class="panel" style="margin-bottom:18px"><h2>Haushaltsstellen</h2><div class="tablewrap"><table><thead><tr><th>Nummer</th><th>Haushaltsstelle</th><th class="num">Kosten</th></tr></thead><tbody>'+group.stations.map(s=>'<tr><td>'+esc(s.code)+'</td><td>'+esc(s.name)+'</td><td class="num">'+money(s.amount)+'</td></tr>').join('')+'</tbody></table></div></section><section class="panel" style="margin-bottom:18px"><h2>Artikelverbrauch</h2><div class="tablewrap"><table><thead><tr><th>Haushaltsstelle</th><th>Artikel</th><th class="num">Menge</th><th>Einheit</th><th class="num">Einzelpreis</th><th class="num">Gesamt</th></tr></thead><tbody>'+group.products.map(p=>'<tr><td>'+esc(p.station)+'</td><td>'+esc(p.name)+'</td><td class="num">'+fmt(p.quantity)+'</td><td>'+esc(p.unit)+'</td><td class="num">'+money(p.priceCents)+'</td><td class="num">'+money(p.amount)+'</td></tr>').join('')+'</tbody></table></div></section><section class="panel"><h2>Entnahmescheine</h2>'+(rows.length?rows.map(r=>'<div class="listrow"><div><strong>'+esc(r.no)+'</strong><div class="small muted">'+esc(r.stationName)+' · '+esc(r.date)+' · '+r.lines.length+' Pos.</div></div><div class="actions"><strong>'+money(receiptTotal(r))+'</strong><button class="btn" data-details="'+esc(r.id)+'">Details</button></div></div>').join(''):'<div class="empty">Keine Buchungen vorhanden.</div>')+'</section>';
 $('#year').onchange=e=>{year=e.target.value;renderReport()};$('#stationFilter').onchange=e=>{filterStation=e.target.value;renderReport()};$('#export').onclick=async()=>{let ready=await sync();if(!ready&&!confirm('Der Export enthält nur die auf diesem Gerät vorhandenen Daten. Trotzdem exportieren?'))return;exportXlsx()};document.querySelectorAll('[data-details]').forEach(b=>b.onclick=()=>details(rows.find(r=>r.id===b.dataset.details)));
}
function details(r){modal('<div class="between"><h2>Entnahmeschein</h2><button class="btn close">×</button></div><p><strong>'+esc(r.no)+'</strong><br>'+esc(r.stationName)+' · '+esc(r.date)+'</p>'+r.lines.map(l=>'<div class="listrow"><div>'+esc(l.name)+'<div class="small muted">'+fmt(l.quantity)+' '+esc(l.unit)+' · '+money(l.priceCents)+'</div></div><strong>'+money(lineTotal(l))+'</strong></div>').join('')+'<div class="receipt-total">Gesamt <strong>'+money(receiptTotal(r))+'</strong></div><p>'+esc(r.note)+'</p><button id="void" class="btn danger">Entnahmeschein stornieren</button>');$('#void').onclick=()=>{if(confirm('Gesamten Entnahmeschein stornieren?')){if(emit('void',{receiptId:r.id})){closeModal();toast('Entnahmeschein storniert.')}}}}
function renderWelcome(){let role=currentRole();$('#heading').textContent='QR-Lagerbuch';$('#subtitle').textContent='Verbrauch und Abrechnung · Google Drive';
 let title=role==='revoked'?'Dieses Gerät wurde gesperrt':role==='pending'?'Freigabe ausstehend':state.folderId?'Gerät freischalten':'Anmeldung erforderlich';
 $('#content').innerHTML='<section class="panel" style="max-width:600px;margin:35px auto"><h2>'+esc(title)+'</h2><p class="muted">'+(role==='revoked'?'Bitte wende dich an den Hauptrechner.':role==='pending'?'Am Hauptrechner unter Geräteverwaltung dieses Gerät freischalten. Danach erneut abgleichen.':state.folderId?'Dieses Gerät ist neu. Beantrage die Freigabe unter einem eindeutigen Namen.':'Melde dich wie beim Zählerbuch mit deinem Google-Konto an. Es wird ein eigener Drive-Ordner für das QR-Lagerbuch verwendet.')+'</p>'+(state.folderId&&!role&&tokenValid()?'<div class="field"><label class="label">Gerätename</label><input id="requestName" maxlength="100" placeholder="z. B. Handy Hausmeister"></div><button id="requestDevice" class="btn primary wide" '+(busy?'disabled':'')+'>Freigabe beantragen</button>':'<button id="welcomeAction" class="btn primary wide">'+(tokenValid()?'Synchronisieren':'Mit Google anmelden')+'</button>')+'<p class="help">Die Webseite enthält keine Verbrauchsdaten. Daten bleiben im Google-Konto und im Browser des freigeschalteten Geräts.</p></section>';
 if(!state.folderId&&!state.events.length&&!state.outbox.length){let restore=document.createElement('div');restore.className='field';restore.style.marginTop='16px';restore.innerHTML='<label class="label">Vorhandene lokale Sicherung wiederherstellen (optional)</label><input id="welcomeRestore" type="file" accept=".json,application/json">';$('#content section').appendChild(restore);$('#welcomeRestore').onchange=async e=>{try{let b=JSON.parse(await e.target.files[0].text());if(b.format!=='qr-lagerbuch-backup-v1'||!Array.isArray(b.state?.events)||!Array.isArray(b.state?.outbox)||!b.state?.device||!b.state?.config?.account)throw Error('Ungültige Sicherung.');if(persist(b.state)){accessToken='';tokenExpires=0;render();toast('Sicherung wiederhergestellt. Bitte mit zugehörigem Google-Konto anmelden.')}}catch(err){toast(err.message,true)}}}
 if($('#requestDevice'))$('#requestDevice').onclick=requestDevice;if($('#welcomeAction'))$('#welcomeAction').onclick=()=>tokenValid()?sync(true):login();
}
function settings(){if(!tokenValid()){login();return}modal('<div class="between"><h2>Google Drive</h2><button class="btn close">×</button></div><p><strong>'+esc(state.config.accountName||'Google-Konto')+'</strong></p><p class="help">Lagerbuch-Ordner: QR-Lagerbuch. Google-Anmeldung kann nach Ablauf des Zugriffs erneut erforderlich sein. Offline-Buchungen bleiben lokal gespeichert.</p><div class="stack"><button id="syncNow" class="btn primary wide">Jetzt abgleichen</button>'+(adminRole()?'<button id="manageDevices" class="btn wide">Geräte verwalten</button>':'')+'<button id="backup" class="btn wide">Lokale Sicherung herunterladen</button><button id="signout" class="btn wide">Google-Verbindung pausieren</button></div><p class="help">Gerätesperre gilt innerhalb der Lagerbuch-App. Google-Drive-Zugriff desselben Kontos wird dadurch nicht widerrufen.</p><div class="field"><label class="label">Sicherung auf leerem Gerät wiederherstellen</label><input id="restore" type="file" accept=".json,application/json"></div>');
 $('#syncNow').onclick=()=>{closeModal();sync(true)};if($('#manageDevices'))$('#manageDevices').onclick=manageDevices;
 $('#signout').onclick=()=>{accessToken='';tokenExpires=0;account=null;closeModal();render();toast('Google-Verbindung pausiert. Lokal gespeicherte Entnahmen bleiben erhalten.')};
 $('#backup').onclick=()=>downloadURL(URL.createObjectURL(new Blob([JSON.stringify({format:'qr-lagerbuch-backup-v1',state},null,2)],{type:'application/json'})),'Lagerbuch-Sicherung.json');
 $('#restore').onchange=async e=>{try{if(state.events.length||state.outbox.length||state.draft.lines.length)throw Error('Nur in einem leeren Lagerbuch wiederherstellen.');let b=JSON.parse(await e.target.files[0].text());if(b.format!=='qr-lagerbuch-backup-v1'||!Array.isArray(b.state?.events)||!Array.isArray(b.state?.outbox)||!b.state?.device)throw Error('Ungültige Sicherung.');if(persist(b.state)){accessToken='';tokenExpires=0;closeModal();render();toast('Sicherung wiederhergestellt. Bitte mit zugehörigem Google-Konto anmelden.')}}catch(err){toast(err.message,true)}};
}
function downloadURL(url,name){let link=document.createElement('a');link.href=url;link.download=name;link.click()}
const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function sheet(rows){return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+rows[0].map((_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(i===0?18:25)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>'<c r="'+String.fromCharCode(65+j)+(i+1)+'"'+(i===0?' s="1"':typeof v==='number'&&String(rows[0][j]).includes('(€)')?' s="2"':'')+(typeof v==='number'?'><v>'+v+'</v></c>':' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>')).join('')+'</row>').join('')+'</sheetData><autoFilter ref="A1:'+String.fromCharCode(64+rows[0].length)+rows.length+'"/></worksheet>'}
function zipStore(files){const enc=new TextEncoder(),chunks=[],central=[];let offset=0,cs=0;function crc32(bytes){let c=-1;for(let b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^-1)>>>0}function hdr(n){const a=new Uint8Array(n),v=new DataView(a.buffer);return{a,u16:(o,x)=>v.setUint16(o,x,true),u32:(o,x)=>v.setUint32(o,x,true)}}for(let [name,s] of Object.entries(files)){let n=enc.encode(name),b=enc.encode(s),crc=crc32(b),l=hdr(30);l.u32(0,0x04034b50);l.u16(4,20);l.u32(14,crc);l.u32(18,b.length);l.u32(22,b.length);l.u16(26,n.length);chunks.push(l.a,n,b);let c=hdr(46);c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u32(16,crc);c.u32(20,b.length);c.u32(24,b.length);c.u16(28,n.length);c.u32(42,offset);central.push(c.a,n);cs+=46+n.length;offset+=30+n.length+b.length}let end=hdr(22);end.u32(0,0x06054b50);end.u16(8,Object.keys(files).length);end.u16(10,Object.keys(files).length);end.u32(12,cs);end.u32(16,offset);return new Blob([...chunks,...central,end.a],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
function exportXlsx(){const rows=reportReceipts(),g=summaryRows(rows),total=rows.reduce((a,r)=>a+receiptTotal(r),0);
 const sheet1=[['Gebäude','Haushaltsstellennr.','Haushaltsstelle','Entnahmescheine','Gesamtkosten (€)'],...g.stations.map(s=>[s.building,s.code,s.name,s.count,s.amount/100]),['GESAMT','','',rows.length,total/100],['Gebäudesummen','','','',''],...g.buildings.map(b=>[b.name,'','',b.count,b.amount/100])];
 const sheet2=[['Gebäude','Haushaltsstellennr.','Haushaltsstelle','Artikelnr.','Artikel','Menge','Einheit','Einzelpreis (€)','Gesamtkosten (€)'],...g.products.map(p=>[p.building,p.stationCode,p.station,p.code,p.name,p.quantity,p.unit,p.priceCents/100,p.amount/100])];
 const sheet3=[['Entnahmeschein','Datum','Gebäude','Haushaltsstellennr.','Haushaltsstelle','Artikelnr.','Artikel','Menge','Einheit','Einzelpreis (€)','Gesamtkosten (€)','Gerät','Notiz'],...g.details.map(({r,l})=>[r.no,r.date,r.building,r.stationCode,r.stationName,l.code,l.name,l.quantity,l.unit,l.priceCents/100,lineTotal(l)/100,r.device,r.note])];
 let names=['Gesamtübersicht','Artikelverbrauch','Einzelbuchungen'],sheets=[sheet1,sheet2,sheet3],rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',main='http://schemas.openxmlformats.org/spreadsheetml/2006/main',pkg='http://schemas.openxmlformats.org/package/2006/relationships',files={'[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((n,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>','_rels/.rels':'<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+names.map((n,i)=>'<sheet name="'+xml(n)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>','xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'">'+names.map((n,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId4" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>','xl/styles.xml':'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1D6B50"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'};
 sheets.forEach((s,i)=>files['xl/worksheets/sheet'+(i+1)+'.xml']=sheet(s));const url=URL.createObjectURL(zipStore(files));downloadURL(url,'Lagerbuch_Abrechnung_'+year+'.xlsx');setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Excel-Datei erstellt.')
}
$('#connect').onclick=settings;$('#refresh').onclick=()=>sync(true);window.addEventListener('online',()=>sync());window.addEventListener('offline',()=>syncStatus());window.addEventListener('focus',()=>sync());document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});setInterval(()=>{if(!document.hidden)sync()},30000);
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').then(()=>navigator.storage?.persist?.()).catch(()=>{});
render();sync();
