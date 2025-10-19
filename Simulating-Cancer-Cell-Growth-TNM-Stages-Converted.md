# Simulating Cancer Cell Growth and Visualizing TNM Stages

Cancer is characterized by abnormal cell growth and spread, so an effective visualization must simulate key cancer cell behaviors and illustrate the TNM staging progression in an educational yet clinically accurate way. This guide compiles research on modeling the physics of tumor growth and outlines how to visualize Tumor–Node–Metastasis (TNM) stages for cancers (with a focus on breast cancer as an example, but adaptable to other types). The goal is to provide the web development team with clear instructions to build an interactive, web-based cancer simulation (avoiding Unity or other plugins) with modern, intuitive controls. We emphasize scientific accuracy (e.g. reflecting real cell behavior and staging definitions) while keeping the presentation engaging and understandable.

## Modeling the Physics of Cancer Cell Simulation

To faithfully simulate cancer, we need to capture the hallmarks of cancer cell behavior in a computational model [[1](#ref1), [2](#ref2)]. This means our simulation must allow cells to proliferate, invade and interact much like real tumor cells. Important cellular behaviors to include are:

### Key Cellular Behaviors

#### Uncontrolled Cell Proliferation

Cancer cells divide repeatedly without normal growth controls. In simulation, each cell should have a chance to undergo division (mitosis) and spawn new cells. For example, an agent-based model might assign each cell a probability of dividing at each time step [[3](#ref3)], representing the tumor's exponential early growth. Over time, the overall growth will slow as constraints arise (tumors do not grow purely exponentially but tend toward a Gompertzian plateau as resources deplete [[4](#ref4)]). We should incorporate this slowing of growth by, for instance, making division less likely in overcrowded conditions or as the tumor reaches large sizes.

#### Cell Death (Apoptosis/Necrosis)

Not all cancer cells survive indefinitely. Our model should allow cells to die due to factors like nutrient starvation or programmed cell death. For instance, we can include a small probability of random cell death per time step [[3](#ref3)], and if a cell is completely surrounded (no access to space or blood supply) it may become quiescent or eventually necrotic [[5](#ref5)]. In large tumor clusters, cells in the core can be set to die off when they lack oxygen. (In reality, tumors without blood vessel support cannot grow beyond ~1–2 mm in size; beyond that, the interior becomes hypoxic and necrotic [[6](#ref6)].) Including this effect will make the simulation more realistic – for example, if the tumor grows too large without angiogenesis, central cells can be marked as dead (changing color) to simulate a necrotic core.

#### Cell Motility and Invasion

Cancer cells can migrate and invade surrounding tissue. To simulate this, cells should be able to move or "push" into available space rather than remaining static. In a grid-based model, a cell might randomly move into adjacent empty spots [[3](#ref3)]. In a physics-based model, we treat cells as particles that can push against each other and spread outward. We want the tumor mass to expand and infiltrate the environment over time, which can be achieved by modeling mechanical forces – e.g. slight repulsion between cells so they don't overlap and naturally spread outward as new cells are added. This will illustrate the tumor's local invasion (growth "through tissue" in medical terms [[7](#ref7)]). If simulating breast cancer, for instance, we could start with cells confined inside a duct (for ductal carcinoma in situ, Stage 0), then allow them to break through a boundary to simulate invasion into surrounding breast tissue for Stage I.

#### Heterogeneity (Different Cell Types & States)

Though not required for a basic visual, it adds depth to show that a tumor is not homogeneous. Advanced simulations include different cell species (e.g. cancer cells, immune cells, stromal cells) or different cancer cell states (stem-like cells, quiescent cells, etc.). For educational purposes we might highlight a few types: for example, show cancer stem cells (cells with unlimited replicative potential) vs. ordinary tumor cells that have a division limit [[3](#ref3)]. We might color-code cells by certain properties (e.g. blue for quiescent/dormant cells, red for actively dividing cells, etc.) to convey that a tumor has an internal structure. However, this level of detail is optional – the primary focus is on overall tumor growth and spread.

#### Angiogenesis (Blood Supply Growth)

As an optional advanced feature, consider simulating angiogenesis because it is critical for tumor expansion. Tumor cells under hypoxic stress release factors (like VEGF) that spur new blood vessel growth toward the tumor [[8](#ref8), [9](#ref9)]. In a full simulation, we could introduce blood vessel sprouts when the tumor reaches a certain size. Visually, tiny branching structures (vessel networks) could be shown infiltrating the tumor, and after vascularization the tumor's growth rate could accelerate (since it now has oxygen/nutrients). Including angiogenesis adds scientific accuracy (teaching that a tumor needs blood supply to grow beyond a pinpoint [[6](#ref6)]), but implementing vessel dynamics can be complex. At minimum, we might simply indicate when vascular support is established (for example, a message or icon appearing when the tumor reaches a size threshold). This ties into clinical knowledge but can be skipped if too complex, since TNM staging doesn't explicitly enumerate angiogenesis.

#### Metastatic Spread

To simulate metastasis, our model should allow a subset of cells to detach from the primary tumor and travel to other parts of the simulated environment. Metastasis could be triggered stochastically when the tumor reaches a certain stage or size (e.g. a small probability that a cell becomes invasive enough to enter circulation). We don't need to simulate the full circulatory system; instead, we can represent metastasis by teleporting a cancer cell to a new location representing a distant organ. For example, once the primary tumor is large (late Stage II or Stage III), we could have one or more cells "appear" in a distant organ site (perhaps after a brief animation of a cell moving through a vessel). This new clump of cells will then grow as a metastatic tumor. It's important to communicate that cancer often first spreads locally (to nearby lymph nodes) before distant organs [[10](#ref10)], so our simulation can mirror that sequence – first show nearby lymph node involvement (regional spread), then a distant metastasis event. Metastatic behavior is a crucial aspect because Stage IV in TNM is defined by distant metastasis [[11](#ref11)].

### Modeling Approach

There are two primary modeling paradigms we can use – off-lattice agent-based simulation or on-lattice cellular automata – both of which have been successfully applied to tumor growth:

#### Agent-Based (Off-Lattice) Model

Treat each cell as an individual object with physical properties in continuous space. This is like a particle simulation where cells are circles (in 2D) or spheres (in 3D) that exert forces on each other (e.g. slight repulsion to avoid overlap, adhesion if desired, etc.). When a cell divides, we create a new cell object at the same location, then slightly displace them so they push each other, allowing the tumor to expand. Using a physics engine (for example Matter.js, a 2D JavaScript physics library) can simplify handling collisions and packing of cells. Matter.js supports features like stable collision stacking of many bodies and can realistically simulate hundreds of circular cells pressing against each other [[12](#ref12)]. In practice, we could initialize one cell, then on each simulation step update positions via the physics engine and introduce new cells for divisions. The advantage is intuitive physics – the tumor behaves like a cluster of soft balls expanding, naturally creating an irregular spherical mass. This approach makes it easy to simulate invasion (cells automatically fill in available space and can be pushed into new areas). We will need to manage performance (hundreds or thousands of cell objects) but modern browsers can handle this, especially with simple shapes and by limiting the total cell count if needed (or by approximating beyond a certain number).

#### Cellular Automaton / Grid (On-Lattice) Model

Define a grid (2D or 3D array) where each cell occupies one or more grid sites (pixels or voxels). Update rules then dictate cell behavior (e.g. if a cell has an empty neighbor grid space, it may move or proliferate into it). This is simpler to implement logic-wise and was used in some cancer models (e.g., Enderling et al.'s model of tumor dormancy uses a grid where each cell can divide, move, or die based on local rules [[13](#ref13)]). One powerful variant is the Cellular Potts Model (CPM), which represents cells as patches of pixels that can change shape on a lattice according to energy minimization rules (favoring adhesion, volume conservation, etc.) [[14](#ref14)]. CPMs can capture cell morphology and crowding effects well, and they have been widely used to model tumor growth and cell migration [[2](#ref2)]. The benefit of a grid-based approach is that it can naturally handle complex behaviors (like cell stickiness, chemotaxis gradients, etc.) with a clear rule set. However, implementing a CPM from scratch is non-trivial. The good news is that JavaScript libraries exist for this: for instance, **Artistoo** is an open-source JS library specifically designed to run interactive Cellular Potts Model simulations in the browser [[15](#ref15)]. It allows real-time, in-browser simulation of thousands of cells with behaviors like proliferation, apoptosis, and chemotaxis, without a big performance hit [[16](#ref16)]. We could leverage such a library to handle the heavy lifting of the cell dynamics. If we choose a simpler cellular automaton, we might use a grid of fixed size and represent cells as colored squares (or use small circles drawn on canvas corresponding to grid positions).

#### Recommendation

For clarity and visual appeal, an agent-based approach with a physics engine (off-lattice) is a good starting point. It will let us show cells as distinct round shapes that physically grow into a tumor mass. The rules can be kept straightforward (random division, random death, outward movement due to cell–cell pressure), which is enough to demonstrate tumor expansion. References show that even simplified models can capture realistic tumor kinetics, as in one demo where cells were given probabilities to divide, move, or die, leading to a dynamic growing cluster [[3](#ref3)]. If more biological detail is desired later (like adhesive cell clusters, or differentiating cell types), we can consider using Artistoo's CPM for a more advanced simulation [[2](#ref2)] or integrate aspects of a cellular automaton. But a physics-based particle model should meet our needs for an educational visualization and can be implemented with plain JavaScript and libraries.

**Example:** A 3D tumor growth simulation interface (SimuLife) showing a cluster of cancer cells (gray spheres) surrounded by other cells in the microenvironment (green). This web-based tool visualizes thousands of cells in real time and allows parameter adjustments via the GUI [[17](#ref17), [18](#ref18)]. Our visualization will be simpler, but demonstrates that interactive, browser-based 3D simulations of tumors are feasible.

## Visualizing TNM Stages in the Simulation

The TNM staging system is used clinically to describe cancer's extent, and our visualization will incorporate TNM to stay clinically sound. TNM stands for **Tumor, Node, Metastasis** [[19](#ref19)]:

### T (Primary Tumor)

Size and extent of the main tumor mass [[19](#ref19)]. In our visualization, the Tumor component can be represented by the growing cluster of cancer cells at the primary site. We will visually correlate the cluster's size (or volume) with T status. For example, a small visible lump corresponds to T1, while a large mass extending into neighboring areas would be T3 or T4. We can include a scale or ruler in the graphics (e.g. a line showing centimeters) to give a sense of tumor diameter. Alternatively, a text label can update with approximate tumor size. As the simulation runs or the timeline slider moves, users will see the tumor physically enlarging, which directly demonstrates the T progression (from an initial tiny lump to a large invasive mass).

### N (Regional Lymph Nodes)

Involvement of nearby lymph nodes [[20](#ref20)]. We should depict at least one or two regional lymph nodes near the primary tumor site (for breast cancer, the axillary lymph nodes in the armpit are the typical ones). Initially, these nodes are clean (N0). When the cancer spreads regionally, we will visually indicate node involvement (N1, N2, etc.) – for instance, a node icon or circle could change color to indicate it now contains cancer. If we simulate cell movement, we can have a few cancer cells break away from the primary tumor and appear in the lymph node region, illustrating how tumor cells colonize a node. This can occur mid-way through the timeline (e.g. corresponding to Stage II or III depending on cancer type). The number of affected nodes can also be shown (perhaps multiple node icons lighting up) to suggest N1 vs N2. However, to keep it simple we might just show one representative lymph node turning "positive." The key educational point is to show cancer spreading locally to lymph nodes before it goes systemic [[10](#ref10)].

### M (Distant Metastasis)

Whether the cancer has spread to distant organs [[21](#ref21)]. This is a critical event that we will highlight in the visualization. For the Metastasis component, we will depict at least one secondary tumor in a distant organ once the cancer reaches an advanced stage. For example, in a breast cancer scenario, common metastatic sites are bone, lung, liver, or brain [[10](#ref10)]. We could choose one (say, a spot in the liver or lung) to illustrate. Visually, this could be done by having an outline of a distant organ on screen, or a small inset diagram, where a new tumor appears when metastasis occurs. If we want to be more general, we could simply place a "distant organ" icon at some corner of the scene and make a tumor grow there to signify M1 disease. An optional animation could show how cells travel through blood or lymph to get there (perhaps a cell moving along a blood vessel graphic from the primary tumor to the new site) [[22](#ref22), [23](#ref23)]. At the point of metastasis, we change the M indicator from M0 to M1 in the UI. Distant metastasis will correspond to Stage IV in the timeline (the final stage), since any M1 automatically means stage IV [[24](#ref24)].

With TNM elements represented, we also need to convey the overall stage grouping (0–IV). Typically, stages are defined as follows [[25](#ref25)]:

### Stage 0

"Carcinoma in situ" – abnormal cells are present only in their place of origin and have not invaded nearby tissue [[11](#ref11)]. In our visual, this could be the very beginning: a tiny cluster of cancerous cells that is confined. For example, a few cells inside a duct (for breast ductal carcinoma in situ) before breaking out. We might denote this by drawing a boundary (like a thin membrane) around the initial cluster to indicate it hasn't broken through. Stage 0 is essentially Tis N0 M0.

### Stage I

Early stage invasive cancer – a small tumor that has begun to invade the local tissue, but no lymph nodes involved (N0) and no metastasis (M0). We will show a growing small tumor in the breast (for instance) at Stage I. Perhaps at Stage I the tumor diameter might be up to a few centimeters (clinically often T1 or T2). The visualization would show the cluster a bit larger than at Stage 0 and now clearly outside the original boundary (if we drew one). Lymph nodes remain normal (we do not highlight them yet).

### Stage II

This often indicates a larger tumor (medium-sized) and/or spread to a few local lymph nodes (N1) but still no distant metastasis [[26](#ref26), [27](#ref27)]. In our visualization, by Stage II the primary tumor cluster will be noticeably larger. We can introduce some lymph node involvement here if following breast cancer specifics (e.g. Stage IIA vs IIB in breast depend on tumor size and node status). To simplify, we could say Stage II in the demo = tumor of moderate size + maybe 1 lymph node lighting up to indicate regional spread beginning. This shows the user that the cancer is extending its reach beyond the primary site.

### Stage III

This is locally advanced disease – typically a large tumor and/or extensive regional node involvement, but still no distant metastasis [[28](#ref28), [29](#ref29)]. Visually, Stage III would have the primary tumor as a large mass (perhaps occupying a significant portion of the organ) and multiple lymph nodes involved. For example, we could have two or three node icons colored to indicate cancer in them, or a bigger highlight on the nodal area. The tumor might also be shown invading beyond the immediate organ boundary (for instance, a breast tumor at Stage III might be invading chest wall or skin – we can depict it as an irregular shape protruding further than before). Essentially, the scene should convey an aggressive local spread: big tumor + regional spread (but still M0).

### Stage IV

Distant metastatic cancer – cancer cells have spread to other organ(s) far from the primary [[24](#ref24)]. This is the final stage and the most critical visually. By Stage IV, we will show everything: the primary tumor is large (as in Stage III, maybe even a bit larger or with necrotic core), lymph nodes are positive, and now a secondary tumor is visible in a distant organ (this is the hallmark of stage IV). For example, we could pop up a small cluster of cells in the lung area or as a separate cluster labeled "metastasis in bone." The simulation can illustrate how a cell from the primary tumor has seeded this new site (possibly replaying that traveling cell animation for effect). Stage IV = any M1 by definition, so even if the primary tumor was small but a metastasis occurred, it is stage IV. In our timeline, though, metastasis will likely occur after the tumor grows large – which is realistic for many cancers but we note to users that sometimes even smaller tumors can metastasize early (every cancer type is different). We will accompany the Stage IV visualization with a clear label that this is advanced cancer with distant spread.

### Timeline and UI Integration

To tie these stages into the user experience, a timeline slider or progression control will be used. The slider will span from Stage 0 through Stage IV, and as the user moves it, the visualization updates to show the state of the cancer at that stage. Each stage can have a tooltip or caption explaining what's happening (e.g. "Stage II – tumor ~3cm, cancer cells found in 1 lymph node, no distant spread"). We will use the widely accepted descriptions of stages [[11](#ref11)] to ensure the text is accurate. The slider might snap to the five major stage positions for convenience, but we could also allow a smooth interpolation between them (showing intermediate growth between stages for a more continuous animation). For example, between Stage I and II, the tumor will gradually enlarge and at some point a lymph node will turn positive.

In addition to the slider, we can include UI elements that highlight the TNM values explicitly. For instance, a small legend might read "T2 N1 M0" when at Stage II, then change to "T3 N2 M0" at Stage III, and "T4 N3 M1" at Stage IV (those exact values are just examples). This reinforces the TNM concept: as the animation grows the tumor and adds spread, the TNM classification codes update accordingly. We will base these on typical definitions (for breast cancer, T4 might mean tumor >5cm or with chest wall invasion, N3 multiple nodes, etc., but we won't go too granular – just enough to show that higher numbers mean more extensive disease [[30](#ref30), [31](#ref31)]).

Finally, we'll ensure the staging visual is clinically sound by cross-checking with oncology sources. The NCI definitions already give us the blueprint for mapping visual cues to stage [[32](#ref32), [11](#ref11)]. Our aim is that an educator or clinician reviewing this would agree that it correctly represents how cancer progresses: from an in situ lesion, to a localized tumor, to regional spread, and finally distant metastasis.

## Interactive and Educational Features

To maximize educational impact, the visualization will be richly interactive and informative. Below are the planned interactive features and how the web team should implement them:

### Timeline Slider (Time/Stage Control)

The core interaction is the timeline slider that moves through cancer progression. The slider should be labeled or color-coded by stage (0 through IV). As the user drags it, the simulation should update in real-time – smoothly interpolating the tumor growth and spread. One way to implement this is to pre-run the simulation behind the scenes (or use a deterministic model) to record the state of the system at various time points corresponding to each stage. Then, sliding can interpolate between those states. Another approach is to tie the slider value to the simulation's iteration count: moving the slider to a certain point could fast-forward or rewind the simulation algorithm to that point. For simplicity, discrete key frames at Stage 0, I, II, III, IV can be defined, and intermediate slider positions can linearly morph the visuals between these key frames. The slider should also allow animation playback: a play/pause button can animate the slider forward to show the tumor growing automatically (this caters to users who want to watch the progression like a video). Modern web libraries (like D3.js or just CSS/JS transitions) can handle smooth updates of SVG/Canvas elements as the slider moves. We will mark the stage transitions clearly on the slider (perhaps small ticks with labels "0, I, II, III, IV").

### Dynamic Labels and Stats

As mentioned, we will display text labels for the current TNM values and possibly tumor size. For example, a label might read "Tumor size: 4.2 cm (T2); Nodes involved: 1 (N1); Metastasis: None (M0)" during a certain stage. Implement this by updating text elements on the DOM or canvas whenever the slider or simulation state changes. This gives users a quantitative feel to complement the visuals, and ties directly into clinical terminology (reinforcing learning of what T/N/M mean). Another statistic to show could be "Number of tumor cells: X" which our simulation can track. This emphasizes how cell count explodes over time, linking to concepts like tumor doubling time.

### Hover/Click for Information

To deepen the educational value, consider adding interactivity where users can click on components for more info. For instance, clicking on the primary tumor could pop up a brief note about "This is the primary tumor. Its growth is fueled by mutations causing uncontrolled cell division." Clicking on the lymph node could explain "Cancer cells have spread to this lymph node via lymphatic vessels [[22](#ref22)]," and clicking on the distant metastasis could show "A metastatic tumor in the liver – containing cells that originated from the primary breast tumor (metastatic breast cancer in liver) [[33](#ref33)]." These tooltips or info boxes can be implemented with HTML overlays or canvas draw, triggered by event listeners on those objects. Make sure to style them clearly (perhaps with an icon "i" that appears when hovering an element to hint the user they can interact). This feature turns the visualization into an exploratory learning tool.

### Cancer Type Selection

While our primary walkthrough is with breast cancer, the framework should be flexible to illustrate other popular cancer types (e.g. lung, colon, prostate, melanoma). We can include a dropdown or buttons to switch the scenario. Each cancer type choice would load a different configuration – setting the scene (organ background and location of nodes/organs), and adjusting timeline events according to that cancer's typical progression. For example, choosing Lung Cancer might show a tumor in a lung, nodes in the mediastinum, and a brain metastasis for Stage IV (since lung cancer often spreads to brain). Colon Cancer could show a colon wall tumor, local lymph nodes, and a liver metastasis (common for colon via the portal vein). The underlying simulation engine can remain the same, only the initial conditions and placement of metastasis targets change. To implement this, structure your code so that organ-specific parameters (like initial tumor location, list of regional nodes, likely metastatic organ location) are loaded from a JSON or configuration when a cancer type is selected. The visualization elements (drawings of organs or body parts) can be SVG or images that you swap in. By supporting multiple types, the tool becomes more "interesting" as requested, and emphasizes differences and commonalities in how cancers spread. Ensure, however, that for each type the staging criteria are correctly represented (we may consult specific staging charts if needed – e.g. melanoma's definition of stages is slightly different, etc. – but TNM is a backbone for most solid tumors [[34](#ref34)]).

### Reset/Replay and User Control

Include basic controls like a reset button (to restart the simulation back to Stage 0) and pause/resume (especially if the simulation runs in real-time alongside slider). This is standard for any interactive simulation and improves user experience, allowing them to replay the progression or stop at a point to examine it. If using an automated animation, ensure the user can take manual control via the slider at any time (e.g. dragging the slider should pause the auto-play).

### Visual Design Considerations

The simulation should be visually clear. Use distinct colors for different elements: e.g. cancer cells could be depicted in a standout color (bright pink/red for breast tumor cells is common in medical diagrams), while normal tissues/background are a neutral color. Lymph nodes can be drawn as small circles – color them green normally, turning bright red when cancerous, for instance. Metastatic tumors in other organs might be shown with the same color as the primary tumor to indicate they are the same cancer (as a teaching point: metastatic tumors are made of the original cancer's cells [[33](#ref33)], e.g. breast cancer cell in the bone). If showing blood or lymph vessels, use thin lines/tubes in intuitive colors (blue for veins, etc.). Also consider adding a subtle grid or scale in the background so users can gauge size (for example, a 1 cm grid in the background of the tissue section, or a scale bar). Labels for stages should be prominent at the top or bottom of the visualization for orientation.

### Performance Optimization

Since this will be entirely web-based, performance is key for smooth interactivity. We recommend using WebGL for rendering if doing a 3D or a large-scale 2D simulation, because it can handle many objects by offloading to the GPU. Libraries like Three.js can render thousands of spheres (cells) efficiently and provide features like lighting and materials to make cells look tangible. If the dev team is comfortable with Three.js, it would be ideal for a polished 3D tumor model (we could even add slight transparency to the tumor to hint at its 3D structure). On the other hand, if we keep it 2D, the HTML5 Canvas or SVG can suffice. Canvas is better for a large number of objects (using the 2D context or WebGL context directly), whereas SVG might struggle with hundreds of nodes (but could handle simpler diagrams for organs and a smaller number of cell representations). We might use a hybrid: canvas/WebGL for the cell simulation (fast animation), and overlay SVG/HTML for static elements like labels, organ outlines, and UI controls. This separation also makes it easier to manage interactivity (since HTML elements can have onClick events for tooltips, etc., while the canvas handles the raw simulation drawing).

### Existing Tools and Libraries

The development can be accelerated by considering existing libraries:

- **Artistoo** (for CPM simulations) could be used if we want a robust simulation backbone with minimal coding [[15](#ref15)]. It's already designed for interactive biology simulations and might allow us to define cell behaviors (division, adhesion, etc.) and simply visualize the grid. If the team finds implementing physics from scratch challenging, Artistoo is an attractive option that runs in-browser and is optimized for interactive use [[16](#ref16)].

- **Matter.js** or **Planck.js** could handle 2D collisions for physics-based approach, or **Ammo.js** for 3D physics if we want realistic bounce/packing of cells. Given that cells are soft, we might not need complex physics beyond simple collision avoidance. Sometimes a custom simple algorithm (e.g. each frame, check overlaps and separate overlapping cells) might work if the number of cells is moderate. But using a well-tested physics engine ensures stability (Matter.js, for example, provides stable stacking which is useful to simulate a pile of cells without them jittering or compressing unnaturally [[12](#ref12)]).

- For UI elements like sliders and buttons, standard HTML inputs or a UI library (even something like **dat.GUI** or **jQuery UI slider**) can be used. Keep the UI intuitive: labeled buttons for reset/play, a slider with stage ticks, and maybe checkboxes to toggle auxiliary visuals (like "Show blood vessels" or "Show grid") if we include those options.

- We should also test across browsers to ensure the simulation runs consistently (Chrome, Firefox, etc.), since JavaScript performance can vary. Given that JavaScript is cross-platform, any modern device with a browser (desktop, tablet, possibly even phones in a simplified mode) could run this simulation [[35](#ref35)]. That accessibility is a big advantage over a Unity plugin approach, and indeed one reason we avoid Unity is so users won't need any special installations – everything runs with standard web technology [[18](#ref18)].

### Educational Annotations

To make the visualization primarily educational (as required), consider adding short textual explanations at each stage. For example, when the slider hits Stage III, a small paragraph could fade in next to the graphic: "Stage III: The primary tumor is large and has spread to regional lymph nodes (under the arm). It has not yet spread to distant organs. Treatment at this stage often involves… etc." We can curate these explanations from reputable sources (like NCI or ACS) to ensure accuracy and helpfulness. These can either be always visible or toggleable (perhaps an "info" mode). At minimum, include captions or a legend that defines any color-coding and symbols used (so a user knows what the green vs red colors represent, for instance). The inclusion of these annotations ensures the visualization isn't just visually engaging but also informative in a self-contained way.

## Implementation Roadmap

To summarize for the development team, here is a step-by-step outline to build out the visualization and interactivity:

### 1. Set Up the Scene and UI

Start by creating the HTML/CSS layout for the simulation. This includes a canvas or WebGL context for drawing the tumor simulation, a slider input for the timeline, and placeholders for labels (stage, TNM values, etc.). Also add buttons for play/pause and reset. Ensure the slider has marks or labels for Stage 0, I, II, III, IV. If supporting multiple cancer types, include a dropdown at the top for cancer type selection.

### 2. Develop the Simulation Engine

Implement the underlying simulation of cell behavior. For initial simplicity, you might use a 2D grid approach:

- Create a grid array representing tissue space, or manage a list of cell objects with x,y coordinates if doing off-lattice.
- Write functions for cell division (adding a new cell), cell movement, and cell death according to rules described (you can start with probabilities and simple neighbor checks).
- Make sure each simulation step updates the state (positions of cells, which nodes have cells, etc.).
- Alternatively, if using a physics engine (Matter.js), set up the world with circular bodies for cells and simply spawn new bodies for divisions, relying on the engine to handle movement (you may give each new cell a small outward velocity so it naturally pushes into free space).
- Keep track of time steps corresponding to approximate "weeks/months" of tumor growth in the real world (this is mostly to synchronize with the stage – e.g. Stage I might correspond to a tumor age of X months, Stage IV Y months, though we can compress this timeline arbitrarily for visualization).

### 3. Link Simulation to Slider (Timeline)

Decide on a mapping between slider position and simulation state. One way is to run the simulation continuously in the background (or on demand) and have predetermined time indices for each stage:

- e.g. 0% = simulation step 0 (Stage 0), 25% = step N1 (Stage I), 50% = step N2 (Stage II), etc.
- Run the simulation until it reaches an end condition (like until a metastasis event has occurred and stable – Stage IV). Store snapshots of the state at those key points.
- When slider is moved, interpolate between the nearest snapshot states or simply jump to the snapshot if aligning exactly with a stage.
- For smoother animation, you can actually run the simulation incrementally as the slider moves (especially if the slider is scrubbed slowly). This might require throttling to not recompute too often – perhaps run the sim to the required step in chunks if the slider jumps.
- Test that moving the slider quickly doesn't cause performance lag. It might be necessary to skip frames (that is, if the slider is dragged rapidly from Stage 0 to IV, you don't simulate every single intermediate step in detail – you might fast-forward by larger increments).

### 4. Render the Visualization

Based on the simulation state at a given time, draw the scene:

- Draw the primary tumor's cells. In 2D, you can draw small circles for each cell (possibly grouping overlapping ones or using a sprite technique if performance is an issue). In 3D (Three.js), you might render each cell as a sphere in a group. However, thousands of individual spheres might be heavy; using geometry instancing or point sprites could be more efficient. Since this is advanced, starting with a 2D representation (top-down or cross-sectional view of the tumor) might be prudent, and later you can embellish with 3D.
- Draw the organ context: e.g. an outline of a breast or lung. This can be a static SVG/background image. It helps the user locate where the tumor is. For breast cancer, a simple schematic of a torso or just the breast with an armpit area for nodes will do.
- Draw lymph nodes (small circles). Position them appropriately relative to the organ image. (For breast, cluster in the armpit; for other cancers, e.g. lung, in the center chest).
- Draw the distant organ icon/place. For example, a small outline of lungs in a corner (if illustrating lung metastasis) or a bone icon. Even a generic body silhouette with a highlighted organ could work to show site of metastasis.
- Use color changes or blinking effects to indicate when nodes or metastasis become involved. For instance, the moment a metastasis appears, you could briefly highlight it or play a short animation (like the cell traveling or the metastasis node growing from tiny to visible). These cues draw the user's attention to new developments.
- Add textual labels next to each major element: label the lymph node group, label the distant organ icon, etc. So the user knows what they are looking at (e.g. a label "Lymph Nodes" near the node graphics).

### 5. Implement Stage Transitions and Events

Program special events at certain stages:

- **Stage 0 to I**: if you depicted an in situ boundary, at Stage I you can animate a "breakthrough" – maybe fade out the boundary or show cells crossing it.
- When nodes first become involved (transition to N1), maybe animate a small red cell moving along a line from the tumor to the node to visually indicate how cancer spreads through lymphatic vessels [[22](#ref22)]. Then turn the node color to indicate metastasis.
- When distant metastasis occurs (Stage IV), animate a cell traveling through a blood vessel (perhaps a curving path) to the distant organ icon and then animate the growth of the metastatic tumor there. This can be done with a simple timed animation: e.g. over 2 seconds, move a small dot from primary to secondary site, then spawn a cluster at secondary site that gradually enlarges.
- Ensure these animations are synced with slider position if the user scrubs manually (perhaps only play them in auto-play mode, and if scrubbing, jump to end states directly to avoid confusion).

### 6. Incorporate User Interactions and Tooltips

Add event listeners for clicks or hovers:

- When user hovers over the primary tumor, show a tooltip "Primary Tumor (uncontrolled growing mass of cancer cells). Size: ~X cm."
- Hover over lymph node (once involved) shows "Cancer has spread to lymph node(s) (regional metastasis)."
- Hover over distant tumor shows "Distant metastasis in [organ]. This is Stage IV cancer."
- Possibly have an "info" toggle that if turned on will display persistent annotations next to each element instead of on hover (for users on touch devices or who might miss hover cues).
- If possible, incorporate a "drug treatment" interactive just as a fun addition: e.g., a button "Apply Chemotherapy" could temporarily stop tumor growth or shrink it, to show treatment effect. This is not in the original scope, but it could be an engaging extension – for instance, upon clicking, you could remove a percentage of cells (simulate tumor shrinking) and explain that treatment can reduce tumor burden. This would reinforce the clinical aspect (though keeping it optional prevents distraction from the main purpose of showing natural progression).

### 7. Testing and Validation

Once assembled, test the visualization for both accuracy and usability:

- Check that the stages appear in the correct order and that each stage's depiction matches medical descriptions. You might run it by a medical expert or use a cancer staging reference to ensure, for example, that Stage II isn't shown with distant metastasis or that Stage IV indeed has a metastasis visible.
- Ensure performance is smooth (aim for at least 30 FPS animation when playing). If there are slowdowns with too many cell objects, consider optimizations like limiting the cell count. (A real tumor can have billions of cells, but visually we don't need more than perhaps a few hundred dots to represent it – the user will get the idea of a mass growing).
- Verify the interactivity on various device types. If on mobile, the slider might be harder to manipulate; consider adding buttons for "Next Stage" as an alternative for those users.
- **Accessibility**: if possible, include descriptive text so that someone who can't view the animation can still get information (for example, an ARIA-live region that updates textually with the stage description as the slider moves).
- **Browser compatibility**: use standard web APIs and test on Chrome, Firefox, Safari. Avoid anything that might require additional installation. The entire app should run by simply opening the webpage, with no security warnings or plugins – this was a design goal akin to the SimuLife project, which emphasized being purely web-based for accessibility [[18](#ref18)].

By following this roadmap, the web development team will create a fully web-coded interactive cancer visualization that avoids proprietary platforms and remains easily accessible. The end result will be an engaging tool where users can slide through time to watch a cancer evolve from a single cell to metastatic disease, witnessing visually how the tumor grows and spreads (the "physics" of cell accumulation) and how that correlates with clinical staging (TNM). This can serve as a powerful educational demonstration for students, patients, or the general public, with the confidence that the content is backed by real oncology principles [[32](#ref32), [11](#ref11)] and state-of-the-art modeling approaches [[2](#ref2), [36](#ref36)].

## References

<a id="ref1"></a>[1] Bloch et al., PLOS One 2015 – [An Interactive Tool for Animating Biology, and Its Use in Spatial and Temporal Modeling of a Cancerous Tumor and Its Microenvironment](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0133484)

<a id="ref2"></a>[2] Wortel & Textor, eLife 2021 – [Artistoo, a library to build, share, and explore simulations of cells and tissues in the web browser](https://elifesciences.org/articles/61288)

<a id="ref3"></a>[3] Mathematical Oncology Blog 2020 – [The benefits of building and working with interactive simulations](https://mathematical-oncology.org/blog/benefits-of-building-interactive-simulations.html)

<a id="ref4"></a>[4] Jeanquartier et al., BMC Syst Biol 2016 – [In silico modeling for tumor growth visualization](https://bmcsystbiol.biomedcentral.com/articles/10.1186/s12918-016-0318-8)

<a id="ref5"></a>[5] Mathematical Oncology – Cell quiescence and necrosis

<a id="ref6"></a>[6] Bloch et al., PLOS One 2015 – Tumor angiogenesis necessity

<a id="ref7"></a>[7] Huntsman Cancer Institute – [Metastatic Cancer](https://healthcare.utah.edu/huntsmancancerinstitute/treatment/metastatic-cancer)

<a id="ref8"></a>[8] PLOS One 2015 – VEGF and angiogenesis

<a id="ref9"></a>[9] PLOS One 2015 – Blood vessel growth

<a id="ref10"></a>[10] Huntsman Cancer Institute – Metastatic spread patterns

<a id="ref11"></a>[11] Huntsman Cancer Institute – Stage definitions

<a id="ref12"></a>[12] [Matter.js - a 2D rigid body JavaScript physics engine](https://brm.io/matter-js/)

<a id="ref13"></a>[13] Mathematical Oncology – Enderling tumor dormancy model

<a id="ref14"></a>[14] eLife 2021 – Cellular Potts Model

<a id="ref15"></a>[15] eLife 2021 – Artistoo library

<a id="ref16"></a>[16] eLife 2021 – Artistoo performance

<a id="ref17"></a>[17] PLOS One 2015 – SimuLife interface

<a id="ref18"></a>[18] PLOS One 2015 – Web-based accessibility

<a id="ref19"></a>[19] NCI – [Cancer Staging](https://www.cancer.gov/about-cancer/diagnosis-staging/staging)

<a id="ref20"></a>[20] NCI – Regional lymph nodes

<a id="ref21"></a>[21] NCI – Distant metastasis

<a id="ref22"></a>[22] Huntsman Cancer Institute – Lymphatic vessel spread

<a id="ref23"></a>[23] Huntsman Cancer Institute – Blood vessel spread

<a id="ref24"></a>[24] Huntsman Cancer Institute – Stage IV definition

<a id="ref25"></a>[25] Huntsman Cancer Institute – Stage grouping

<a id="ref26"></a>[26] NCI – Stage II definition

<a id="ref27"></a>[27] NCI – Regional spread

<a id="ref28"></a>[28] Huntsman Cancer Institute – Stage III definition

<a id="ref29"></a>[29] NCI – Locally advanced disease

<a id="ref30"></a>[30] NCI – T classification

<a id="ref31"></a>[31] NCI – N classification

<a id="ref32"></a>[32] NCI – Cancer staging fact sheet

<a id="ref33"></a>[33] Huntsman Cancer Institute – Metastatic tumor composition

<a id="ref34"></a>[34] NCI – TNM system for solid tumors

<a id="ref35"></a>[35] Mathematical Oncology – JavaScript cross-platform benefits

<a id="ref36"></a>[36] BMC Syst Biol 2016 – [In silico modeling for tumor growth visualization](https://bmcsystbiol.biomedcentral.com/articles/10.1186/s12918-016-0318-8)

<a id="ref37"></a>[37] NCI – Cancer Staging Fact Sheet

<a id="ref38"></a>[38] Huntsman Cancer Institute – [Metastatic Cancer Information](https://healthcare.utah.edu/huntsmancancerinstitute/treatment/metastatic-cancer)

