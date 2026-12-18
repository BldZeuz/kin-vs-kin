// Shop pictures painted on the covered side of each sign.
const ICONS = [
  <path key="fish" d="M8 50Q36 18 68 46L92 26V74L68 54Q36 82 8 50zM26 44a4 4 0 1 0 .1 0z" fillRule="evenodd" />,
  <path key="boot" d="M30 12H60V54L88 66Q94 72 92 86H30zM30 24v6H60v-6z" fillRule="evenodd" />,
  <path key="pot" d="M24 44H72V50Q92 42 94 58T72 72Q66 86 48 86T22 70Q6 66 6 40H16Q16 50 24 54zM34 30H62V38H34zM44 18h8v10h-8z" />,
  <path key="key" d="M28 30a20 20 0 1 0 18 28H58V70H68V58H76V74H88V46H46A20 20 0 0 0 28 30zM28 42a8 8 0 1 1-.1 0z" fillRule="evenodd" />,
  <path key="loaf" d="M12 46Q10 26 34 28H68Q92 26 88 46 86 54 80 54V80H20V54Q14 54 12 46zM36 40v28h6V40zM56 40v28h6V40z" fillRule="evenodd" />,
  <path key="comb" d="M10 24H90V44H84V80H76V44H68V80H60V44H52V80H44V44H36V80H28V44H20V80H10z" />,
  <path key="pear" d="M54 10 60 14 54 28Q68 34 66 48 84 60 78 76 70 92 50 92T22 76Q16 60 34 48 32 32 48 28z" />,
  <path key="umbrella" d="M46 12h8v6Q88 22 92 54 82 44 72 54 62 44 54 52V78Q54 92 40 92T26 78h8Q34 84 40 84T46 78V52Q38 44 28 54 18 44 8 54 12 22 46 18z" />,
]
export const ShopIcon = ({ n, size }) => (
  <svg viewBox="0 0 100 100" width={size} height={size} fill="currentColor" aria-hidden="true">{ICONS[n % ICONS.length]}</svg>
)
