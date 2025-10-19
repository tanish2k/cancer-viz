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
    precision highp float;
    varying vec2 v_uv;
    uniform vec2 u_resolution;
    uniform float u_time;

    // Color definitions - using #define for WebGL 1.0 compatibility
    #define NORMAL_CELL vec3(0.608, 0.494, 0.741)
    #define NORMAL_NUCLEUS vec3(0.420, 0.298, 0.541)
    #define CANCER_CELL vec3(0.910, 0.455, 0.231)
    #define CANCER_NUCLEUS vec3(0.722, 0.349, 0.133)
    #define BACKGROUND vec3(0.827, 0.827, 0.827)
    #define TISSUE_LAYER vec3(0.886, 0.886, 0.886)
    #define VESSEL_COLOR vec3(0.95, 0.95, 0.95)
    #define PANEL_BORDER vec3(0.7, 0.7, 0.7)

    // Random function for cell placement
    float random(vec2 st) {
        return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
    }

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
    
    // Fractal noise for more organic variation
    float fbm(vec2 p) {
        float value = 0.0;
        float amplitude = 0.5;
        float frequency = 1.0;
        
        for (int i = 0; i < 3; i++) {
            value += amplitude * smoothNoise(p * frequency);
            frequency *= 2.0;
            amplitude *= 0.5;
        }
        
        return value;
    }

    // Smooth rounded rectangle function with waviness
    float roundedBox(vec2 p, vec2 size, float radius, float waviness) {
        // Add organic waviness using noise
        float wave = fbm(p * 8.0) * waviness;
        
        vec2 d = abs(p) - size + radius;
        return length(max(d, 0.0)) - radius + wave;
    }

    // Circle function for nucleus
    float circle(vec2 uv, vec2 center, float radius) {
        return length(uv - center) - radius;
    }

    // Parameters for cell appearance (easily adjustable)
    #define CELL_WIDTH 0.115        // Width of cell body
    #define CELL_HEIGHT 0.18        // Height of cell body
    #define CELL_ROUNDNESS 0.025    // Corner roundness
    #define CELL_BORDER_WIDTH 0.008 // Thickness of cell border
    #define CELL_SPACING 0.01       // Gap between cells
    #define NUCLEUS_SIZE 0.025      // Radius of nucleus
    #define NUCLEUS_OFFSET_Y -0.01  // Vertical offset of nucleus from center
    #define CELL_WAVINESS 0.003     // Organic border waviness

    // Draw a single cell with border and nucleus
    vec3 drawCell(vec2 uv, vec2 cellCenter, bool isCancer) {
        // Local coordinates relative to cell center
        vec2 localUV = uv - cellCenter;
        
        // Cell body (rounded rectangle with waviness)
        vec2 cellSize = vec2(CELL_WIDTH, CELL_HEIGHT);
        float cellDist = roundedBox(localUV, cellSize, CELL_ROUNDNESS, CELL_WAVINESS);
        
        // Cell border (slightly larger rounded rectangle with waviness)
        float borderDist = roundedBox(localUV, cellSize + CELL_BORDER_WIDTH, CELL_ROUNDNESS + CELL_BORDER_WIDTH, CELL_WAVINESS);
        
        // Nucleus position (slightly offset)
        vec2 nucleusPos = vec2(0.0, NUCLEUS_OFFSET_Y);
        float nucleusDist = circle(localUV, nucleusPos, NUCLEUS_SIZE);
        
        // Colors
        vec3 cellBorderColor = isCancer ? CANCER_CELL : NORMAL_CELL;
        vec3 cellBodyColor = vec3(1.0); // White interior
        vec3 nucleusColor = isCancer ? CANCER_NUCLEUS : NORMAL_NUCLEUS;
        
        // Build the cell from inside out
        vec3 color = vec3(0.0); // Transparent/background
        
        // Draw border
        if (borderDist < 0.0) {
            color = cellBorderColor;
        }
        
        // Draw white cell body
        if (cellDist < 0.0) {
            color = cellBodyColor;
        }
        
        // Draw nucleus
        if (nucleusDist < 0.0) {
            color = nucleusColor;
        }
        
        return color;
    }

    // Draw vessels for stage 4
    vec3 drawVessels(vec2 uv, vec2 panelUV) {
        vec3 vesselColor = vec3(0.0);
        
        // Blood vessel - branching white tube
        vec2 start = vec2(0.7, 0.45);
        float bloodVessel = 0.0;
        
        // Main blood vessel branch
        float mainDist = abs(panelUV.y - 0.45 - sin(panelUV.x * 3.0) * 0.05);
        bloodVessel += smoothstep(0.015, 0.01, mainDist);
        
        // Branch upward
        if (panelUV.x > 0.4) {
            float branch1Dist = abs(panelUV.y - (0.45 + (panelUV.x - 0.4) * 0.8) - sin(panelUV.x * 4.0) * 0.03);
            bloodVessel += smoothstep(0.012, 0.008, branch1Dist);
        }
        
        // Lymphatic vessel - lower curved vessel
        float lymphDist = abs(panelUV.y - 0.65 - sin(panelUV.x * 2.5) * 0.08);
        float lymphVessel = smoothstep(0.013, 0.009, lymphDist);
        
        vesselColor = VESSEL_COLOR * (bloodVessel + lymphVessel);
        
        return vesselColor;
    }

    // Determine if a cell should be cancer based on stage and position
    bool isCancerCell(int stage, vec2 cellPos) {
        // For now, all cells are normal - we'll add cancer logic later
        // Stage 1: All normal cells
        if (stage == 1) {
            return false;
        }
        
        // Stage 2: 1-2 cells become abnormal
        if (stage == 2) {
            if ((cellPos.x == 6.0 && cellPos.y == 2.0) || 
                (cellPos.x == 7.0 && cellPos.y == 1.0)) {
                return true;
            }
            return false;
        }
        
        // Stage 3: More cells are cancer
        if (stage == 3) {
            // Will implement proper pattern later
            return false;
        }
        
        // Stage 4: Majority are cancer
        if (stage == 4) {
            // Will implement proper pattern later
            return false;
        }
        
        return false;
    }

    // Draw cell grid for a panel
    vec3 drawCellGrid(vec2 panelUV, int stage) {
        // Grid layout parameters
        float cols = 8.0;
        float rows = 3.0;
        
        // Calculate cell spacing in UV coordinates
        float totalCellWidth = (CELL_WIDTH * 2.0 + CELL_SPACING) * cols;
        float totalCellHeight = (CELL_HEIGHT * 2.0 + CELL_SPACING) * rows;
        
        // Starting position to center the grid
        float startX = (1.0 - totalCellWidth) * 0.5;
        float startY = 0.05;
        
        // Calculate bounds of cell grid area
        float gridLeft = startX;
        float gridRight = startX + totalCellWidth;
        float gridTop = startY;
        float gridBottom = startY + totalCellHeight;
        
        // Determine background color based on position
        vec3 color;
        if (panelUV.x >= gridLeft && panelUV.x <= gridRight && 
            panelUV.y >= gridTop && panelUV.y <= gridBottom) {
            // Inside grid area: use light purple (tissue color)
            color = NORMAL_CELL;
        } else {
            // Outside grid area: use gray background
            color = BACKGROUND;
        }
        
        // Draw cells - loop bounds must be constant in GLSL
        for (float y = 0.0; y < 3.0; y += 1.0) {
            for (float x = 0.0; x < 8.0; x += 1.0) {
                vec2 cellPos = vec2(x, y);
                
                // Calculate cell center with proper spacing
                vec2 cellCenter = vec2(
                    startX + (x + 0.5) * (CELL_WIDTH * 2.0 + CELL_SPACING),
                    startY + (y + 0.5) * (CELL_HEIGHT * 2.0 + CELL_SPACING)
                );
                
                bool isCancer = isCancerCell(stage, cellPos);
                vec3 cellColor = drawCell(panelUV, cellCenter, isCancer);
                
                // Blend cell onto background (only if not transparent)
                if (length(cellColor) > 0.01) {
                    color = cellColor;
                }
            }
        }
        
        // Draw tissue layers below cells
        if (panelUV.y > 0.65 && panelUV.y < 0.72) {
            color = TISSUE_LAYER;
        } else if (panelUV.y > 0.72 && panelUV.y < 0.79) {
            color = mix(TISSUE_LAYER, BACKGROUND, 0.3);
        } else if (panelUV.y > 0.79 && panelUV.y < 0.86) {
            color = mix(TISSUE_LAYER, BACKGROUND, 0.5);
        } else if (panelUV.y > 0.86) {
            color = mix(TISSUE_LAYER, BACKGROUND, 0.7);
        }
        
        // Add vessels for stage 4
        if (stage == 4) {
            vec3 vessels = drawVessels(panelUV, panelUV);
            color = mix(color, vessels, step(0.01, length(vessels)));
        }
        
        return color;
    }

    void main() {
        vec2 uv = v_uv;
        
        // Determine which panel we're in
        float panelWidth = 0.25;
        int panelIndex = int(floor(uv.x / panelWidth));
        // Clamp to valid panel range (0-3)
        if (panelIndex < 0) panelIndex = 0;
        if (panelIndex > 3) panelIndex = 3;
        
        // Local UV within the panel
        vec2 panelUV = vec2(
            fract(uv.x / panelWidth),
            uv.y
        );
        
        // Draw panel border
        float borderWidth = 0.008;
        float panelLeft = float(panelIndex) * panelWidth;
        float panelRight = panelLeft + panelWidth;
        
        vec3 finalColor;
        
        // Check if we're on a border
        bool onBorder = (uv.x < panelLeft + borderWidth || 
                        uv.x > panelRight - borderWidth ||
                        uv.y < borderWidth || 
                        uv.y > 1.0 - borderWidth);
        
        // Add gaps between panels
        float gapWidth = 0.015;
        bool inGap = (panelIndex < 3 && 
                     uv.x > panelRight - gapWidth && 
                     uv.x < panelRight);
        
        if (inGap) {
            finalColor = vec3(1.0); // White gap
        } else {
            // Draw the cell grid for this stage
            int stage = panelIndex + 1;
            finalColor = drawCellGrid(panelUV, stage);
            
            // Apply rounded corner effect
            float cornerRadius = 0.03;
            vec2 cornerCheck = panelUV;
            
            // Top-left corner
            if (panelUV.x < cornerRadius && panelUV.y < cornerRadius) {
                float dist = distance(panelUV, vec2(cornerRadius, cornerRadius));
                if (dist > cornerRadius) {
                    finalColor = vec3(1.0);
                }
            }
            // Top-right corner
            if (panelUV.x > 1.0 - cornerRadius && panelUV.y < cornerRadius) {
                float dist = distance(panelUV, vec2(1.0 - cornerRadius, cornerRadius));
                if (dist > cornerRadius) {
                    finalColor = vec3(1.0);
                }
            }
            // Bottom-left corner
            if (panelUV.x < cornerRadius && panelUV.y > 1.0 - cornerRadius) {
                float dist = distance(panelUV, vec2(cornerRadius, 1.0 - cornerRadius));
                if (dist > cornerRadius) {
                    finalColor = vec3(1.0);
                }
            }
            // Bottom-right corner
            if (panelUV.x > 1.0 - cornerRadius && panelUV.y > 1.0 - cornerRadius) {
                float dist = distance(panelUV, vec2(1.0 - cornerRadius, 1.0 - cornerRadius));
                if (dist > cornerRadius) {
                    finalColor = vec3(1.0);
                }
            }
            
            // Apply subtle border
            if (onBorder) {
                finalColor = mix(finalColor, PANEL_BORDER, 0.3);
            }
        }
        
        gl_FragColor = vec4(finalColor, 1.0);
    }
`;

// WebGL setup and initialization
function initWebGL() {
    const canvas = document.getElementById('cancerCanvas');
    
    if (!canvas) {
        console.error('Canvas element not found');
        return;
    }
    
    console.log('Canvas found, initializing WebGL...');
    
    const gl = canvas.getContext('webgl', { antialias: true, alpha: false }) || 
               canvas.getContext('experimental-webgl', { antialias: true, alpha: false });
    
    if (!gl) {
        console.error('WebGL is not supported in your browser');
        alert('WebGL is not supported in your browser');
        return;
    }
    
    console.log('WebGL context created');
    
    // Set canvas size - ensure it has dimensions
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    
    console.log(`Canvas size: ${canvas.width}x${canvas.height} (DPR: ${dpr})`);
    
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.9, 0.9, 0.9, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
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
        
        console.log(`${type === gl.VERTEX_SHADER ? 'Vertex' : 'Fragment'} shader compiled successfully`);
        return shader;
    }
    
    // Create program
    const vertexShader = compileShader(vertexShaderSource, gl.VERTEX_SHADER);
    const fragmentShader = compileShader(fragmentShaderSource, gl.FRAGMENT_SHADER);
    
    if (!vertexShader || !fragmentShader) {
        console.error('Shader compilation failed');
        return;
    }
    
    const program = gl.createProgram();
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Program linking error:', gl.getProgramInfoLog(program));
        return;
    }
    
    console.log('Shader program linked successfully');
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
    
    // Set uniforms
    const resolutionLocation = gl.getUniformLocation(program, 'u_resolution');
    const timeLocation = gl.getUniformLocation(program, 'u_time');
    
    gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
    
    // Render
    function render(time) {
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform1f(timeLocation, time * 0.001);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        
        // Check for errors
        const error = gl.getError();
        if (error !== gl.NO_ERROR) {
            console.error('WebGL error during render:', error);
        }
    }
    
    // Initial render
    console.log('Starting initial render...');
    render(0);
    console.log('Initial render complete');
    
    // Handle window resize
    window.addEventListener('resize', () => {
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * dpr;
        canvas.height = rect.height * dpr;
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(resolutionLocation, canvas.width, canvas.height);
        render(0);
        console.log('Canvas resized and re-rendered');
    });
    
    console.log('WebGL initialization complete!');
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initWebGL);
} else {
    initWebGL();
}

