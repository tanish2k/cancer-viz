// ===== CELL TYPE DEFINITIONS =====
const CELL_TYPES = {
    NORMAL: 0,
    ABNORMAL: 1
};

const CELL_COLORS = {
    NORMAL: { r: 0.420, g: 0.298, b: 0.541 },      // Dark purple
    ABNORMAL: { r: 0.910, g: 0.455, b: 0.231 }     // Orange #E8743B
};

// ===== SHADER CODE =====
// Vertex shader source
const vertexShaderSource = `
    attribute vec2 a_position;
    varying vec2 v_uv;
    
    void main() {
        v_uv = a_position * 0.5 + 0.5;
        gl_Position = vec4(a_position, 0.0, 1.0);
    }
`;

// Fragment shader source
const fragmentShaderSource = `
    #extension GL_OES_standard_derivatives : enable
    precision highp float;
    varying vec2 v_uv;
    
    // Uniforms for adjustable parameters
    uniform float u_cellSize;
    uniform float u_cellRoundness;
    uniform float u_cellBorder;
    uniform float u_cellSpacing;
    uniform float u_nucleusSize;
    uniform float u_nucleusOffset;
    uniform float u_waviness;
    uniform float u_columns;
    uniform float u_rows;
    uniform float u_pulseAmount;
    uniform float u_cellTypes[72];
    uniform float u_morphAmount;
    uniform float u_maxCells;
    
    // Color definitions
    #define NORMAL_CELL vec3(0.608, 0.494, 0.741)
    #define NORMAL_NUCLEUS vec3(0.420, 0.298, 0.541)
    #define ABNORMAL_CELL vec3(0.910, 0.455, 0.231)
    #define ABNORMAL_NUCLEUS vec3(0.722, 0.267, 0.267)
    #define BACKGROUND vec3(0.827, 0.827, 0.827)
    
    // Simple noise function for organic variation
    float noise(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
    }
    
    // Smooth noise
    float smoothNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        
        float a = noise(i);
        float b = noise(i + vec2(1.0, 0.0));
        float c = noise(i + vec2(0.0, 1.0));
        float d = noise(i + vec2(1.0, 1.0));
        
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }
    
    // Fractal noise for more organic variation - using more octaves for smoother result
    float fbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.5;
        float frequency = 1.0;
        
        // More octaves = smoother, less jagged noise
        for (int i = 0; i < 4; i++) {
            value += amplitude * smoothNoise(p * frequency);
            frequency *= 2.0;
            amplitude *= 0.5;
        }
        
        return value;
    }
    
    // Smooth rounded rectangle function with waviness
    float roundedBox(vec2 p, vec2 size, float radius, float waviness) {
        // Add organic waviness using noise at lower frequency for smoother edges
        // Lower frequency (4.0) = even smoother curves
        float wave = (fbm(p * 4.0) - 0.5) * 2.0 * waviness; // Center around 0
        
        vec2 d = abs(p) - size + radius;
        return length(max(d, 0.0)) - radius + wave;
    }
    
    // Circle function for nucleus
    float circle(vec2 uv, vec2 center, float radius) {
        return length(uv - center) - radius;
    }
    
    // Draw a normal cell with border and nucleus
    vec3 drawNormalCell(vec2 uv, vec2 cellCenter, float cellIndex) {
        // Local coordinates relative to cell center
        vec2 localUV = uv - cellCenter;
        
        // Apply organic pulsing based on cell position for variation
        float pulse = sin(u_pulseAmount + cellIndex * 0.5) * 0.025; // ±2.5% scale
        
        // Cell dimensions with pulse applied: width = u_cellSize, height = 2 * u_cellSize (2:1 ratio)
        vec2 cellSize = vec2(u_cellSize * (1.0 + pulse), u_cellSize * 2.0 * (1.0 + pulse));
        float cellDist = roundedBox(localUV, cellSize, u_cellRoundness, u_waviness);
        
        // Cell border (slightly larger rounded rectangle with waviness)
        float borderDist = roundedBox(localUV, cellSize + u_cellBorder, u_cellRoundness + u_cellBorder, u_waviness);
        
        // Nucleus position (slightly offset)
        // For perfect circle: account for cell 2:1 ratio AND canvas 800x600 (4:3) ratio
        // Canvas: 800 wide / 600 tall = 1.333 aspect
        // Cell: height is 2x width
        // Combined correction: stretch x by 2.0 * (600/800) = 2.0 * 0.75 = 1.5
        vec2 nucleusUV = vec2(localUV.x * 1.5, localUV.y);
        vec2 nucleusPos = vec2(0.0, u_nucleusOffset);
        float nucleusDist = circle(nucleusUV, nucleusPos, u_nucleusSize);
        
        // Colors
        vec3 cellBorderColor = NORMAL_NUCLEUS;
        vec3 cellBodyColor = vec3(1.0); // White interior
        vec3 nucleusColor = NORMAL_NUCLEUS;
        
        // Adaptive anti-aliasing using screen-space derivatives
        // fwidth gives us the rate of change per pixel - perfect for AA
        #ifdef GL_OES_standard_derivatives
            float aaBorder = max(fwidth(borderDist) * 0.5, 0.002);
            float aaCell = max(fwidth(cellDist) * 0.5, 0.002);
            float aaNucleus = max(fwidth(nucleusDist) * 0.5, 0.002);
        #else
            // Fallback for systems without derivatives extension
            float aaBorder = 0.005;
            float aaCell = 0.005;
            float aaNucleus = 0.005;
        #endif
        
        // Calculate masks for each layer with adaptive smooth transitions
        float borderMask = 1.0 - smoothstep(-aaBorder, aaBorder, borderDist);
        float cellMask = 1.0 - smoothstep(-aaCell, aaCell, cellDist);
        float nucleusMask = 1.0 - smoothstep(-aaNucleus, aaNucleus, nucleusDist);
        
        // If outside the border, return transparent
        if (borderMask < 0.001) {
            return vec3(0.0);
        }
        
        // Build color by layering with smooth blending
        vec3 color = cellBorderColor;
        
        // Blend cell body smoothly
        color = mix(color, cellBodyColor, smoothstep(0.0, 1.0, cellMask));
        
        // Blend nucleus smoothly
        color = mix(color, nucleusColor, smoothstep(0.0, 1.0, nucleusMask));
        
        return color;
    }
    
    // Draw an abnormal (cancerous) cell with fluid amoeba-like shape
    vec3 drawAbnormalCell(vec2 uv, vec2 cellCenter, float cellIndex) {
        // Local coordinates relative to cell center
        vec2 localUV = uv - cellCenter;
        
        // Abnormal cells have faster, more erratic pulsing
        float pulse = sin(u_pulseAmount * 1.5 + cellIndex * 0.7) * 0.04; // ±4% scale, more variation
        
        // Add morphing animation for amoeba-like deformation
        float morphOffset = cellIndex * 1.3;
        float morph = sin(u_morphAmount + morphOffset) * 0.15; // Significant morphing
        
        // Cell dimensions with pulse and morph applied
        vec2 cellSize = vec2(u_cellSize * (1.0 + pulse + morph), u_cellSize * 2.0 * (1.0 + pulse + morph));
        
        // Much more aggressive waviness for amoeba shape (10x normal)
        float abnormalWaviness = u_waviness * 10.0;
        
        // Use higher roundness to compensate for extreme waviness
        float abnormalRoundness = u_cellRoundness * 2.5;
        
        float cellDist = roundedBox(localUV, cellSize, abnormalRoundness, abnormalWaviness);
        
        // Cell border with same aggressive waviness
        float borderDist = roundedBox(localUV, cellSize + u_cellBorder, abnormalRoundness + u_cellBorder, abnormalWaviness);
        
        // Nucleus position (slightly offset, same as normal)
        vec2 nucleusUV = vec2(localUV.x * 1.5, localUV.y);
        vec2 nucleusPos = vec2(0.0, u_nucleusOffset);
        float nucleusDist = circle(nucleusUV, nucleusPos, u_nucleusSize);
        
        // Abnormal cell colors (orange)
        vec3 cellBorderColor = ABNORMAL_CELL;
        vec3 cellBodyColor = vec3(1.0, 0.95, 0.9); // Slightly warm white
        vec3 nucleusColor = ABNORMAL_NUCLEUS;
        
        // Adaptive anti-aliasing
        #ifdef GL_OES_standard_derivatives
            float aaBorder = max(fwidth(borderDist) * 0.5, 0.002);
            float aaCell = max(fwidth(cellDist) * 0.5, 0.002);
            float aaNucleus = max(fwidth(nucleusDist) * 0.5, 0.002);
        #else
            float aaBorder = 0.005;
            float aaCell = 0.005;
            float aaNucleus = 0.005;
        #endif
        
        // Calculate masks
        float borderMask = 1.0 - smoothstep(-aaBorder, aaBorder, borderDist);
        float cellMask = 1.0 - smoothstep(-aaCell, aaCell, cellDist);
        float nucleusMask = 1.0 - smoothstep(-aaNucleus, aaNucleus, nucleusDist);
        
        // If outside the border, return transparent
        if (borderMask < 0.001) {
            return vec3(0.0);
        }
        
        // Build color by layering
        vec3 color = cellBorderColor;
        color = mix(color, cellBodyColor, smoothstep(0.0, 1.0, cellMask));
        color = mix(color, nucleusColor, smoothstep(0.0, 1.0, nucleusMask));
        
        return color;
    }
    
    void main() {
        vec2 uv = v_uv;
        
        // Grid layout parameters from uniforms
        float cols = u_columns;
        float rows = u_rows;
        
        // Cell dimensions with 2:1 height:width ratio
        float cellWidth = u_cellSize;
        float cellHeight = u_cellSize * 2.0;
        
        // Calculate cell spacing
        float totalCellWidth = (cellWidth * 2.0 + u_cellSpacing) * cols;
        float totalCellHeight = (cellHeight * 2.0 + u_cellSpacing) * rows;
        
        // Starting position to center the grid
        float startX = (1.0 - totalCellWidth) * 0.5;
        float startY = (1.0 - totalCellHeight) * 0.5;
        
        // Simple approach: purple tissue only in the INNER region between cells
        // Calculate the inner bounding box (excluding outer cell edges)
        float innerLeft = startX + (cellWidth * 2.0 + u_cellSpacing) * 0.5;
        float innerRight = startX + totalCellWidth - (cellWidth * 2.0 + u_cellSpacing) * 0.5;
        float innerTop = startY + (cellHeight * 2.0 + u_cellSpacing) * 0.5;
        float innerBottom = startY + totalCellHeight - (cellHeight * 2.0 + u_cellSpacing) * 0.5;
        
        // Start with gray background everywhere
        vec3 color = BACKGROUND;
        
        // Show purple tissue in the inner region (between cells, not at edges)
        if (cols > 1.0 || rows > 1.0) {
            if (uv.x >= innerLeft && uv.x <= innerRight && 
                uv.y >= innerTop && uv.y <= innerBottom) {
                color = NORMAL_NUCLEUS;
            }
        }
        
        // Draw the actual cells on top
        for (float y = 0.0; y < 6.0; y += 1.0) {
            if (y >= rows) break;
            for (float x = 0.0; x < 12.0; x += 1.0) {
                if (x >= cols) break;
                
                vec2 cellCenter = vec2(
                    startX + (x + 0.5) * (cellWidth * 2.0 + u_cellSpacing),
                    startY + (y + 0.5) * (cellHeight * 2.0 + u_cellSpacing)
                );
                
                // Calculate cell index for pulse variation
                float cellIndex = y * cols + x;
                
                // Get cell type - optimized lookup with early exit
                float cellType = 0.0;
                int maxCheck = int(min(u_maxCells, 72.0));
                for (int i = 0; i < 72; i++) {
                    if (i >= maxCheck) break;  // Early exit for grids smaller than 72
                    if (float(i) == cellIndex) {
                        cellType = u_cellTypes[i];
                        break;
                    }
                }
                
                // Determine cell type and draw accordingly
                vec3 cellColor;
                if (cellType > 0.5) {
                    // Abnormal cell
                    cellColor = drawAbnormalCell(uv, cellCenter, cellIndex);
                } else {
                    // Normal cell
                    cellColor = drawNormalCell(uv, cellCenter, cellIndex);
                }
                
                // Blend cell onto background (only if not transparent)
                if (length(cellColor) > 0.01) {
                    color = cellColor;
                }
            }
        }
        
        gl_FragColor = vec4(color, 1.0);
    }
`;

// Fixed visual parameters (relative to cell size)
const BASE_CELL_SIZE = 0.050;
const CELL_ROUNDNESS_RATIO = 0.020 / 0.050; // Relative to cell size
const CELL_BORDER_RATIO = 0.003 / 0.050;
const CELL_SPACING_RATIO = 0.015 / 0.050;
const NUCLEUS_SIZE_RATIO = 0.022 / 0.050;
const NUCLEUS_OFFSET_RATIO = -0.01 / 0.050;
const WAVINESS_RATIO = 0.009 / 0.050;

// Default parameters
const defaults = {
    numCells: 18,
    columns: 6,
    rows: 3,
    nucleusOffset: NUCLEUS_OFFSET_RATIO,
    pulseAmount: 0,
    numAbnormalCells: 0,
    morphAmount: 0
};

// Current parameters
let params = { ...defaults, cellTypes: new Array(72).fill(CELL_TYPES.NORMAL) };

// Animation state
let organicAnimations = [];
let isDividing = false;
let animeLoadRetries = 0;
const MAX_RETRIES = 50;
let renderScheduled = false;

// Performance: Cache Float32Array to avoid creating new one every frame
let cellTypeArray = new Float32Array(72);
let cellTypesNeedUpdate = true;

// WebGL context and program
let gl, program;

// Uniform locations
let uniformLocations = {};

// Initialize WebGL
function initWebGL() {
    const canvas = document.getElementById('cellCanvas');
    gl = canvas.getContext('webgl', { 
        antialias: true, 
        alpha: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true
    });
    
    if (!gl) {
        alert('WebGL is not supported in your browser');
        return;
    }
    
    // Enable derivatives extension for fwidth() support
    const ext = gl.getExtension('OES_standard_derivatives');
    if (ext) {
        console.log('OES_standard_derivatives extension enabled');
    } else {
        console.warn('OES_standard_derivatives not available, using fallback AA');
    }
    
    // Set canvas size with higher resolution for smoother rendering
    const dpr = Math.min(window.devicePixelRatio * 1.5, 3); // 1.5x boost, cap at 3x
    canvas.width = 800 * dpr;
    canvas.height = 600 * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
    
    // Compile shaders
    const vertexShader = compileShader(vertexShaderSource, gl.VERTEX_SHADER);
    const fragmentShader = compileShader(fragmentShaderSource, gl.FRAGMENT_SHADER);
    
    if (!vertexShader || !fragmentShader) {
        return;
    }
    
    // Create program
    program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error:', gl.getProgramInfoLog(program));
        return;
    }
    
    gl.useProgram(program);
    
    // Create full-screen quad
    const positions = new Float32Array([
        -1, -1,
         1, -1,
        -1,  1,
         1,  1,
    ]);
    
    const positionBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    
    const positionLocation = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(positionLocation);
    gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
    
    // Get uniform locations
    uniformLocations = {
        cellSize: gl.getUniformLocation(program, 'u_cellSize'),
        cellRoundness: gl.getUniformLocation(program, 'u_cellRoundness'),
        cellBorder: gl.getUniformLocation(program, 'u_cellBorder'),
        cellSpacing: gl.getUniformLocation(program, 'u_cellSpacing'),
        nucleusSize: gl.getUniformLocation(program, 'u_nucleusSize'),
        nucleusOffset: gl.getUniformLocation(program, 'u_nucleusOffset'),
        waviness: gl.getUniformLocation(program, 'u_waviness'),
        columns: gl.getUniformLocation(program, 'u_columns'),
        rows: gl.getUniformLocation(program, 'u_rows'),
        pulseAmount: gl.getUniformLocation(program, 'u_pulseAmount'),
        cellTypes: gl.getUniformLocation(program, 'u_cellTypes'),
        morphAmount: gl.getUniformLocation(program, 'u_morphAmount'),
        maxCells: gl.getUniformLocation(program, 'u_maxCells')
    };
    
    // Initialize controls
    initControls();
    
    // Start organic animations
    startOrganicAnimations();
    
    // Initial render
    render();
}

// Compile shader
function compileShader(source, type) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const typeName = type === gl.VERTEX_SHADER ? 'VERTEX' : 'FRAGMENT';
        console.error(`${typeName} shader compilation error:`, gl.getShaderInfoLog(shader));
        gl.deleteShader(shader);
        return null;
    }
    
    return shader;
}

// Optimized render function with batching
function scheduleRender() {
    if (!renderScheduled) {
        renderScheduled = true;
        requestAnimationFrame(() => {
            render();
            renderScheduled = false;
        });
    }
}

// Render function
function render() {
    // Calculate scaled visual parameters based on cell size
    const cellSize = params.cellSize;
    const cellRoundness = cellSize * CELL_ROUNDNESS_RATIO;
    const cellBorder = cellSize * CELL_BORDER_RATIO;
    const cellSpacing = cellSize * CELL_SPACING_RATIO;
    const nucleusSize = cellSize * NUCLEUS_SIZE_RATIO;
    const nucleusOffset = cellSize * params.nucleusOffset; // Use animated value
    const waviness = cellSize * WAVINESS_RATIO;
    
    // Update uniforms with scaled visual parameters
    gl.uniform1f(uniformLocations.cellSize, cellSize);
    gl.uniform1f(uniformLocations.cellRoundness, cellRoundness);
    gl.uniform1f(uniformLocations.cellBorder, cellBorder);
    gl.uniform1f(uniformLocations.cellSpacing, cellSpacing);
    gl.uniform1f(uniformLocations.nucleusSize, nucleusSize);
    gl.uniform1f(uniformLocations.nucleusOffset, nucleusOffset);
    gl.uniform1f(uniformLocations.waviness, waviness);
    gl.uniform1f(uniformLocations.columns, params.columns);
    gl.uniform1f(uniformLocations.rows, params.rows);
    gl.uniform1f(uniformLocations.pulseAmount, params.pulseAmount);
    
    // Only update cell types uniform when it actually changed (performance optimization)
    if (cellTypesNeedUpdate) {
        cellTypeArray.set(params.cellTypes);
        gl.uniform1fv(uniformLocations.cellTypes, cellTypeArray);
        cellTypesNeedUpdate = false;
    }
    
    gl.uniform1f(uniformLocations.morphAmount, params.morphAmount || 0);
    gl.uniform1f(uniformLocations.maxCells, params.numCells);
    
    // Draw
    gl.clearColor(0.827, 0.827, 0.827, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}

// Calculate optimal grid layout for given number of cells
function calculateGrid(numCells) {
    // Aim for roughly 2:1 aspect ratio (width:height) for the grid
    // Since cells are 2:1 (height:width), we want more columns than rows
    const cols = Math.ceil(Math.sqrt(numCells * 2));
    const rows = Math.ceil(numCells / cols);
    return { cols, rows };
}

// Update cell types based on abnormal cell count (center-outward cluster growth)
function updateCellTypes() {
    const totalCells = Math.round(params.numCells);
    const abnormalCount = Math.round(params.numAbnormalCells);
    
    // Reset all to normal
    params.cellTypes.fill(CELL_TYPES.NORMAL);
    
    if (abnormalCount === 0) {
        cellTypesNeedUpdate = true;
        return;
    }
    
    // Calculate center cell
    const { cols, rows } = calculateGrid(totalCells);
    const centerCol = Math.floor(cols / 2);
    const centerRow = Math.floor(rows / 2);
    
    // Get cells by distance from center (for cluster growth)
    const cellDistances = [];
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const index = y * cols + x;
            if (index < totalCells) {
                const dist = Math.sqrt(
                    Math.pow(x - centerCol, 2) + 
                    Math.pow(y - centerRow, 2)
                );
                cellDistances.push({ index, dist });
            }
        }
    }
    
    // Sort by distance and mark closest N cells as abnormal
    cellDistances.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < Math.min(abnormalCount, cellDistances.length); i++) {
        params.cellTypes[cellDistances[i].index] = CELL_TYPES.ABNORMAL;
    }
    
    // Mark that cell types changed
    cellTypesNeedUpdate = true;
}

// Calculate cell size to fit all cells in viewport
function calculateCellSize(cols, rows) {
    // Each cell is 2:1 height:width ratio
    // Cell dimensions: width = cellSize, height = cellSize * 2
    
    // Available space (leaving some margin)
    const availableWidth = 0.95; // 95% of viewport width
    const availableHeight = 0.95; // 95% of viewport height
    
    // Calculate cell size based on width constraint
    // Total width = cols * (cellWidth * 2 + spacing) - spacing
    // cellWidth * 2 because we use cellSize for width
    const cellSizeFromWidth = availableWidth / (cols * 2.0 + (cols - 1) * CELL_SPACING_RATIO);
    
    // Calculate cell size based on height constraint
    // Total height = rows * (cellHeight * 2 + spacing) - spacing
    // cellHeight = cellSize * 2, so total = rows * (cellSize * 4 + spacing) - spacing
    const cellSizeFromHeight = availableHeight / (rows * 4.0 + (rows - 1) * CELL_SPACING_RATIO);
    
    // Use the smaller size to ensure everything fits
    const cellSize = Math.min(cellSizeFromWidth, cellSizeFromHeight, BASE_CELL_SIZE);
    
    return cellSize;
}

// Initialize controls
function initControls() {
    const input = document.getElementById('numCells');
    const display = document.getElementById('numCellsValue');
    const abnormalInput = document.getElementById('numAbnormalCells');
    const abnormalDisplay = document.getElementById('numAbnormalCellsValue');
    
    input.addEventListener('input', (e) => {
        const value = parseInt(e.target.value);
        params.numCells = value;
        display.textContent = value;
        
        // Calculate grid layout
        const { cols, rows } = calculateGrid(value);
        params.columns = cols;
        params.rows = rows;
        
        // Calculate appropriate cell size to fit all cells
        params.cellSize = calculateCellSize(cols, rows);
        
        // Update abnormal cell slider max and cap current value
        abnormalInput.max = value;
        if (params.numAbnormalCells > value) {
            params.numAbnormalCells = value;
            abnormalInput.value = value;
            abnormalDisplay.textContent = value;
        }
        
        updateCellTypes();
        scheduleRender();
    });
    
    // Abnormal cells handler
    abnormalInput.addEventListener('input', (e) => {
        const value = parseInt(e.target.value);
        params.numAbnormalCells = Math.min(value, params.numCells);
        abnormalDisplay.textContent = params.numAbnormalCells;
        
        // Cap if exceeds total cells
        if (params.numAbnormalCells > params.numCells) {
            params.numAbnormalCells = params.numCells;
            abnormalInput.value = params.numAbnormalCells;
        }
        
        updateCellTypes();
        scheduleRender();
    });
    
    // Initialize with default values
    const { cols, rows } = calculateGrid(defaults.numCells);
    params.columns = cols;
    params.rows = rows;
    params.cellSize = calculateCellSize(cols, rows);
    updateCellTypes();
}

// Reset to defaults
function resetToDefaults() {
    params.numCells = defaults.numCells;
    params.nucleusOffset = defaults.nucleusOffset;
    params.numAbnormalCells = defaults.numAbnormalCells;
    
    // Recalculate grid and cell size
    const { cols, rows } = calculateGrid(defaults.numCells);
    params.columns = cols;
    params.rows = rows;
    params.cellSize = calculateCellSize(cols, rows);
    
    document.getElementById('numCells').value = defaults.numCells;
    document.getElementById('numCellsValue').textContent = defaults.numCells;
    document.getElementById('numAbnormalCells').value = defaults.numAbnormalCells;
    document.getElementById('numAbnormalCellsValue').textContent = defaults.numAbnormalCells;
    document.getElementById('numAbnormalCells').max = defaults.numCells;
    
    // Update cell types
    updateCellTypes();
    
    // Restart organic animations to reset their state
    startOrganicAnimations();
    
    render();
}

// Cell division animation
function divideCells() {
    if (isDividing) return; // Prevent multiple divisions at once
    
    // Check if anime.js is loaded
    if (typeof anime === 'undefined') {
        alert('Animation library is loading. Please try again in a moment.');
        return;
    }
    
    const currentCells = params.numCells;
    const targetCells = Math.min(currentCells * 2, 72); // Cap at max
    
    if (currentCells >= 72) {
        return; // Already at maximum
    }
    
    // Maintain abnormal cell ratio during division
    const currentRatio = params.numAbnormalCells / params.numCells;
    
    isDividing = true;
    const divideButton = document.getElementById('divideButton');
    divideButton.disabled = true;
    divideButton.textContent = 'Dividing...';
    
    // Pause organic animations during division
    pauseOrganicAnimations();
    
    anime({
        targets: params,
        numCells: targetCells,
        duration: 1800,
        easing: 'easeInOutQuad',
        update: () => {
            // Recalculate grid layout and cell size
            const { cols, rows } = calculateGrid(Math.round(params.numCells));
            params.columns = cols;
            params.rows = rows;
            params.cellSize = calculateCellSize(cols, rows);
            
            // Update abnormal count proportionally
            const currentAbnormal = Math.round(params.numCells * currentRatio);
            params.numAbnormalCells = currentAbnormal;
            
            // Update UI
            document.getElementById('numCells').value = Math.round(params.numCells);
            document.getElementById('numCellsValue').textContent = Math.round(params.numCells);
            document.getElementById('numAbnormalCells').value = currentAbnormal;
            document.getElementById('numAbnormalCellsValue').textContent = currentAbnormal;
            document.getElementById('numAbnormalCells').max = Math.round(params.numCells);
            
            updateCellTypes();
            scheduleRender();
        },
        complete: () => {
            isDividing = false;
            divideButton.disabled = false;
            divideButton.textContent = 'Divide Cells';
            
            // Resume organic animations
            resumeOrganicAnimations();
        }
    });
}

// Start continuous organic animations
function startOrganicAnimations() {
    // Check if anime.js is loaded
    if (typeof anime === 'undefined') {
        animeLoadRetries++;
        if (animeLoadRetries > MAX_RETRIES) {
            console.error('Failed to load Anime.js after ' + MAX_RETRIES + ' retries');
            return;
        }
        console.warn('Anime.js not loaded yet, retrying... (' + animeLoadRetries + '/' + MAX_RETRIES + ')');
        setTimeout(startOrganicAnimations, 100);
        return;
    }
    
    console.log('Anime.js loaded successfully!');
    
    // Clear any existing animations
    organicAnimations.forEach(anim => anim.pause());
    organicAnimations = [];
    
    // Create time-based animation objects for smooth continuous motion
    const nucleusPhase = { value: 0 };
    const pulsePhase = { value: 0 };
    
    // Nucleus floating animation - smooth sine wave oscillation
    const nucleusAnimation = anime({
        targets: nucleusPhase,
        value: Math.PI * 2,
        duration: 3500,
        easing: 'linear',
        loop: true,
        update: () => {
            // Use sine wave for smooth continuous oscillation between -0.02 and 0.01
            const min = -0.02 / 0.050;
            const max = 0.01 / 0.050;
            const range = (max - min) / 2;
            const center = (max + min) / 2;
            params.nucleusOffset = center + Math.sin(nucleusPhase.value) * range;
            scheduleRender();
        }
    });
    organicAnimations.push(nucleusAnimation);
    
    // Pulse animation - smooth continuous rotation
    const pulseAnimation = anime({
        targets: pulsePhase,
        value: Math.PI * 2,
        duration: 2500,
        easing: 'linear',
        loop: true,
        update: () => {
            params.pulseAmount = pulsePhase.value;
            scheduleRender();
        }
    });
    organicAnimations.push(pulseAnimation);
    
    // Morphing animation for abnormal cells
    const morphPhase = { value: 0 };
    const morphAnimation = anime({
        targets: morphPhase,
        value: Math.PI * 2,
        duration: 2000,
        easing: 'linear',
        loop: true,
        update: () => {
            params.morphAmount = morphPhase.value;
            scheduleRender();
        }
    });
    organicAnimations.push(morphAnimation);
}

// Pause organic animations
function pauseOrganicAnimations() {
    organicAnimations.forEach(anim => anim.pause());
}

// Resume organic animations
function resumeOrganicAnimations() {
    organicAnimations.forEach(anim => anim.play());
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWebGL);
} else {
    initWebGL();
}

