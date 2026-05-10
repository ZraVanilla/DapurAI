# Material Design 3 (M3) System

This project strictly follows the Material Design 3 (M3) specification. 
All color roles, typography, shape, and elevation are managed via CSS Custom Properties (Tokens).

## Color Roles
We use a primary base color of Google Blue (`#0B57D0`) mapping to a light theme palette.

- **Primary**: The main brand color (blue). Used for prominent components like FABs, high-emphasis buttons, and active states.
- **On-Primary**: Color used for text/icons on top of Primary (usually white).
- **Primary Container**: A lower-emphasis fill color for primary elements.
- **On-Primary Container**: High contrast text/icon color on top of Primary Container.
- **Secondary**: Used for less prominent components in the UI.
- **Error**: Used to indicate errors (`#B3261E`).
- **Surface**: The main background color for the app page.
- **Surface Variant**: A darker/different background used for text inputs, dividers, or lower emphasis cards.
- **On-Surface / On-Surface-Variant**: Text colors for readability on surfaces.
- **Surface Container Roles**: Used to create hierarchy and elevation without shadows.
  - Lowest (`#FFFFFF`) -> Low (`#F7F8FA`) -> Default (`#F3F4F6`) -> High (`#EBECEF`) -> Highest (`#E3E4E8`)

## Typography
- **Font Family**: Google Sans, Roboto.
- **Roles**:
  - `Display / Headline / Title`: For large text and headers.
  - `Body / Label`: For main content and small UI text.

## Shapes
- `None` (0px)
- `Extra Small` (4px)
- `Small` (8px)
- `Medium` (12px)
- `Large` (16px) - Used for Cards.
- `Extra Large` (28px) - Used for Modals/Dialogs.
- `Full` (9999px) - Used for Buttons, Pills, FABs.

## Elevation
- **Level 0**: No shadow.
- **Level 1**: Subtle shadow for cards (`0 1px 2px 0 rgba(0,0,0,0.3), 0 1px 3px 1px rgba(0,0,0,0.15)`).
- **Level 2**: Modals, Dropdowns.
