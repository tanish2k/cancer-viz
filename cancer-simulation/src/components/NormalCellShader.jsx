import { useEffect, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import GUI from 'lil-gui';

// Vertex Shader
const vertexShader = `
attribute vec3 position;
varying vec2 v_uv;

void main() {
    v_uv = position.xy * 0.5 + 0.5;
    gl_Position = vec4(position, 1.0);
}
`;

// Fragment Shader
const fragmentShader = `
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

// Color definitions
#define NORMAL_CELL vec3(0.608, 0.494, 0.741)
#define NORMAL_NUCLEUS vec3(0.420, 0.298, 0.541)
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

// Draw a single cell with border and nucleus
vec3 drawCell(vec2 uv, vec2 cellCenter) {
    // Local coordinates relative to cell center
    vec2 localUV = uv - cellCenter;
    
    // Cell dimensions: width = u_cellSize, height = 2 * u_cellSize (2:1 ratio)
    vec2 cellSize = vec2(u_cellSize, u_cellSize * 2.0);
    float cellDist = roundedBox(localUV, cellSize, u_cellRoundness, u_waviness);
    
    // Cell border (slightly larger rounded rectangle with waviness)
    float borderDist = roundedBox(localUV, cellSize + u_cellBorder, u_cellRoundness + u_cellBorder, u_waviness);
    
    // Nucleus position (slightly offset)
    vec2 nucleusPos = vec2(0.0, u_nucleusOffset);
    float nucleusDist = circle(localUV, nucleusPos, u_nucleusSize);
    
    // Colors
    vec3 cellBorderColor = NORMAL_CELL;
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
            color = NORMAL_CELL;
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
            
            vec3 cellColor = drawCell(uv, cellCenter);
            
            // Blend cell onto background (only if not transparent)
            if (length(cellColor) > 0.01) {
                color = cellColor;
            }
        }
    }
    
    gl_FragColor = vec4(color, 1.0);
}
`;

function ShaderScene({ params }) {
  const meshRef = useRef();
  const uniformsRef = useRef({
    u_cellSize: { value: params.cellSize },
    u_cellRoundness: { value: params.cellRoundness },
    u_cellBorder: { value: params.cellBorder },
    u_cellSpacing: { value: params.cellSpacing },
    u_nucleusSize: { value: params.nucleusSize },
    u_nucleusOffset: { value: params.nucleusOffset },
    u_waviness: { value: params.waviness },
    u_columns: { value: params.columns },
    u_rows: { value: params.rows },
  });

  // Update uniforms when params change
  useEffect(() => {
    const uniforms = uniformsRef.current;
    uniforms.u_cellSize.value = params.cellSize;
    uniforms.u_cellRoundness.value = params.cellRoundness;
    uniforms.u_cellBorder.value = params.cellBorder;
    uniforms.u_cellSpacing.value = params.cellSpacing;
    uniforms.u_nucleusSize.value = params.nucleusSize;
    uniforms.u_nucleusOffset.value = params.nucleusOffset;
    uniforms.u_waviness.value = params.waviness;
    uniforms.u_columns.value = params.columns;
    uniforms.u_rows.value = params.rows;
  }, [params]);

  return (
    <mesh ref={meshRef}>
      <planeGeometry args={[2, 2]} />
      <rawShaderMaterial
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniformsRef.current}
      />
    </mesh>
  );
}

export default function NormalCellShader() {
  const guiRef = useRef(null);
  const guiContainerRef = useRef(null);

  // Default parameters
  const defaults = {
    cellSize: 0.050,
    cellRoundness: 0.014,
    cellBorder: 0.002,
    cellSpacing: 0.000,
    nucleusSize: 0.022,
    nucleusOffset: -0.01,
    waviness: 0.010,
    columns: 6,
    rows: 3
  };

  const [params, setParams] = useState({ ...defaults });

  // Initialize GUI
  useEffect(() => {
    if (guiRef.current || !guiContainerRef.current) return;

    const gui = new GUI({ container: guiContainerRef.current, width: 320 });
    guiRef.current = gui;

    // Create a params object that GUI will modify
    const guiParams = { ...params };

    // Grid Layout folder
    const gridFolder = gui.addFolder('Grid Layout');
    gridFolder.add(guiParams, 'columns', 3, 12, 1)
      .name('Columns')
      .onChange(value => setParams(prev => ({ ...prev, columns: value })));
    gridFolder.add(guiParams, 'rows', 2, 6, 1)
      .name('Rows')
      .onChange(value => setParams(prev => ({ ...prev, rows: value })));
    gridFolder.open();

    // Cell Dimensions folder
    const cellDimFolder = gui.addFolder('Cell Dimensions');
    cellDimFolder.add(guiParams, 'cellSize', 0.05, 0.20, 0.001)
      .name('Cell Size')
      .onChange(value => setParams(prev => ({ ...prev, cellSize: value })));
    cellDimFolder.open();

    // Cell Appearance folder
    const cellAppFolder = gui.addFolder('Cell Appearance');
    cellAppFolder.add(guiParams, 'cellRoundness', 0.005, 0.06, 0.001)
      .name('Corner Roundness')
      .onChange(value => setParams(prev => ({ ...prev, cellRoundness: value })));
    cellAppFolder.add(guiParams, 'cellBorder', 0.002, 0.020, 0.001)
      .name('Border Width')
      .onChange(value => setParams(prev => ({ ...prev, cellBorder: value })));
    cellAppFolder.add(guiParams, 'waviness', 0.0, 0.010, 0.0001)
      .name('Border Waviness')
      .onChange(value => setParams(prev => ({ ...prev, waviness: value })));
    cellAppFolder.open();

    // Cell Spacing folder
    const spacingFolder = gui.addFolder('Cell Spacing');
    spacingFolder.add(guiParams, 'cellSpacing', 0.0, 0.05, 0.001)
      .name('Gap Between Cells')
      .onChange(value => setParams(prev => ({ ...prev, cellSpacing: value })));
    spacingFolder.open();

    // Nucleus folder
    const nucleusFolder = gui.addFolder('Nucleus');
    nucleusFolder.add(guiParams, 'nucleusSize', 0.01, 0.05, 0.001)
      .name('Nucleus Size')
      .onChange(value => setParams(prev => ({ ...prev, nucleusSize: value })));
    nucleusFolder.add(guiParams, 'nucleusOffset', -0.05, 0.05, 0.001)
      .name('Vertical Offset')
      .onChange(value => setParams(prev => ({ ...prev, nucleusOffset: value })));
    nucleusFolder.open();

    // Reset button
    gui.add({
      reset: () => {
        setParams({ ...defaults });
        // Update GUI controls to reflect reset values
        Object.keys(defaults).forEach(key => {
          guiParams[key] = defaults[key];
        });
        gui.controllersRecursive().forEach(controller => controller.updateDisplay());
      }
    }, 'reset').name('Reset to Defaults');

    // Cleanup
    return () => {
      gui.destroy();
      guiRef.current = null;
    };
  }, []);

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#1a1a1a' }}>
      {/* GUI Container */}
      <div 
        ref={guiContainerRef}
        style={{
          width: '320px',
          background: '#1a1a1a',
          overflow: 'auto'
        }}
      />
      
      {/* Canvas Container */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '40px' }}>
        <div style={{ width: '800px', height: '600px', border: '3px solid #6B4C8A', borderRadius: '10px', overflow: 'hidden' }}>
          <Canvas
            orthographic
            camera={{ 
              position: [0, 0, 1], 
              zoom: 1,
              left: -1,
              right: 1,
              top: 1,
              bottom: -1,
              near: 0.1,
              far: 10
            }}
            gl={{ 
              antialias: true,
              alpha: false,
              preserveDrawingBuffer: true
            }}
            dpr={3}
            style={{ width: '100%', height: '100%', display: 'block' }}
          >
            <ShaderScene params={params} />
          </Canvas>
        </div>
      </div>
    </div>
  );
}

